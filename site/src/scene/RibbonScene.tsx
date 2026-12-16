import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import { clamp, easeInOut, Spring } from '../lib/math';
import { palette } from '../lib/palette';
import { progressOf } from '../lib/scroll';
import { motion, setIfChanged, useStore } from '../store';
import { CAMERA } from './pose';
import { measureAnchor, Stage } from './Stage';

/* Proportions of the helix, in anchor widths. A "stop" is one project. */
const RADIUS = 0.98;
const STEP = (62 * Math.PI) / 180; // turn between two stops
const RISE = 0.112; // drop between two stops
const TAPE = 0.25; // width of the ribbon
const OVERRUN = 12; // stops of empty ribbon before the first title and after the last
const LEAN = Math.atan(RISE / (RADIUS * STEP)) + 0.07; // brings the front title level, and a little up
const TYPE = { px: 220, size: 0.165 }; // drawn at px, shown at size
const FADE = 0.3; // length of the dissolve at both ends, as height

/* A patch of the ribbon between two stops. uv.x is the stop, for picking and
   fading, or 0 to 1 across the patch, for a texture. */
function patch(from: number, to: number, height: number, radius: number, texture: boolean) {
  const columns = Math.max(8, Math.ceil((to - from) * 18));
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let c = 0; c <= columns; c++) {
    const share = c / columns;
    const stop = from + (to - from) * share;
    const x = Math.sin(stop * STEP);
    const z = Math.cos(stop * STEP);
    for (const edge of [0.5, -0.5]) {
      position.push(x * radius, edge * height - stop * RISE, z * radius);
      normal.push(x, 0, z);
      uv.push(texture ? share : stop, edge + 0.5);
    }
    if (c < columns) {
      const a = c * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/* ---------------------------------------------------------------- materials */

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelViewMatrix) * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

const shared = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  uniform vec2 uLight;
  uniform float uTurn;
  uniform float uReach;

  /* The ribbon dissolves along its own length before it leaves its space. */
  float presence() {
    float away = abs(vUv.x - uTurn) * ${RISE.toFixed(4)};
    return 1.0 - smoothstep(uReach - ${FADE.toFixed(2)}, uReach, away);
  }

  float shine(vec3 n, float power) {
    vec3 light = normalize(vec3(uLight.x * 1.5 - 0.35, 0.35 - uLight.y * 0.5, 0.75));
    return pow(max(dot(n, normalize(light + normalize(vView))), 0.0), power);
  }
`;

/* The inner face, seen on the far side. It sinks into the ground with depth. */
const insideShader = /* glsl */ `
  ${shared}
  uniform vec3 uGround;
  uniform vec3 uGlass;
  uniform vec2 uDepth;

  void main() {
    float far = smoothstep(uDepth.x, uDepth.y, vView.z);
    float rim = smoothstep(0.05, 0.0, min(vUv.y, 1.0 - vUv.y));
    float lit = 0.5 + shine(-normalize(vNormal), 6.0) * 0.3 + rim * 0.5;
    gl_FragColor = vec4(mix(uGround, uGlass, lit * (1.0 - far * 0.8)), presence());
    #include <colorspace_fragment>
  }
`;

/* The outer face is a pane of glass. It shows what is behind it, bent by the
   curve and most of all by the bevelled edges, with a little colour split. */
const glassShader = /* glsl */ `
  ${shared}
  uniform vec3 uGlass;
  uniform sampler2D uBehind;
  uniform vec2 uSize;

  void main() {
    vec3 n = normalize(vNormal);
    float facing = abs(dot(n, normalize(vView)));
    float fresnel = pow(1.0 - facing, 2.6);
    float edge = min(vUv.y, 1.0 - vUv.y);
    float bevel = pow(smoothstep(0.2, 0.0, edge), 2.0);
    float side = vUv.y > 0.5 ? 1.0 : -1.0;

    vec2 at = gl_FragCoord.xy / uSize;
    vec2 bend = vec2(n.x * 0.05 * (0.4 + fresnel), side * bevel * 0.075 + n.y * 0.02);
    vec3 behind = vec3(
      texture2D(uBehind, at - bend * 0.9).r,
      texture2D(uBehind, at - bend).g,
      texture2D(uBehind, at - bend * 1.1).b
    );

    vec3 colour = mix(behind, uGlass, 0.5 + fresnel * 0.35 + bevel * 0.1);

    float outer = smoothstep(0.022, 0.004, edge);
    float inner = smoothstep(0.014, 0.0, abs(edge - 0.062)) * 0.35;
    float top = side > 0.0 ? 1.0 : 0.55;
    float light = shine(n, 90.0) * 0.5 + shine(n, 9.0) * 0.09;
    light += (outer * 0.75 + inner) * top * (0.35 + shine(n, 4.0));
    colour += light;

    gl_FragColor = vec4(colour, presence());
    #include <colorspace_fragment>
  }
`;

/* The label under the title at the front: solid colour, the same light. */
const labelShader = /* glsl */ `
  ${shared}
  uniform vec3 uPop;
  uniform float uAspect;
  uniform float uOpacity;

  void main() {
    vec2 half_ = vec2(uAspect, 1.0) * 0.5;
    vec2 q = abs((vUv - 0.5) * vec2(uAspect, 1.0)) - half_ + 0.3;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.3;
    float soft = fwidth(d);
    vec3 n = normalize(vNormal);
    float rim = smoothstep(-0.05, -0.012, d);
    float top = smoothstep(0.35, 1.0, vUv.y);
    vec3 colour = uPop * (0.94 + shine(n, 5.0) * 0.12);
    colour += shine(n, 70.0) * 0.28 + rim * (0.12 + top * 0.5);
    gl_FragColor = vec4(colour, (1.0 - smoothstep(-soft, soft, d)) * uOpacity);
    #include <colorspace_fragment>
  }
`;

/* The glass is cut from the same hue as the darker of the two base colours,
   only with light in it. */
function glassColour() {
  const tone = { h: 0, s: 0, l: 0 };
  const dark = [palette.ground, palette.type]
    .map((hex) => new Color(hex))
    .sort((a, b) => a.getHSL({ ...tone }).l - b.getHSL({ ...tone }).l)[0];
  dark.getHSL(tone);
  return new Color().setHSL(tone.h, Math.max(0.5, tone.s * 0.85), 0.39);
}

function buildMaterials() {
  const uniforms = {
    uGround: { value: new Color(palette.ground) },
    uType: { value: new Color(palette.type) },
    uPop: { value: new Color(palette.pop) },
    uGlass: { value: glassColour() },
    uLight: { value: new Vector2() },
    uTurn: { value: 0 },
    uReach: { value: 1 },
    uDepth: { value: new Vector2() },
    uBehind: { value: null as WebGLRenderTarget['texture'] | null },
    uSize: { value: new Vector2(1, 1) },
  };
  const make = (fragmentShader: string, own = {}) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      uniforms: { ...uniforms, ...own }, // the shared entries stay linked
    });
  const inside = make(insideShader);
  inside.side = BackSide;
  return {
    uniforms,
    inside,
    glass: make(glassShader),
    label: (aspect: number) => {
      const material = make(labelShader, { uAspect: { value: aspect }, uOpacity: { value: 0 } });
      material.depthWrite = false;
      return material;
    },
  };
}

function buildTitle(text: string, stop: number, label: (aspect: number) => ShaderMaterial) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${TYPE.px}px "Mona Sans Variable", sans-serif`;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 24;
  canvas.height = Math.ceil(TYPE.px * 1.3);
  ctx.font = font; // resizing a canvas clears its state
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 12, canvas.height * 0.53);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;

  /* Long titles shrink to stay clear of their neighbours. */
  const unit = TYPE.size / TYPE.px;
  const room = RADIUS * STEP * 0.88;
  const scale = Math.min(1, room / (canvas.width * unit));
  const half = (canvas.width * unit * scale) / (RADIUS * STEP) / 2;
  const margin = half + 0.085;
  const height = TAPE * 0.94;
  const ink = (color: string) =>
    new MeshBasicMaterial({ map, color, transparent: true, depthWrite: false });
  return {
    map,
    geometry: patch(stop - half, stop + half, canvas.height * unit * scale, RADIUS, true),
    labelGeometry: patch(stop - margin, stop + margin, height, RADIUS, true),
    print: ink(palette.type),
    lifted: ink(palette.ground),
    label: label((2 * margin * RADIUS * STEP) / height),
  };
}

/* Flattens the curve near whole numbers, so each title rests facing you and
   scrolling never has to be taken over to make it snap. */
function settle(position: number) {
  const nearest = Math.round(position);
  const offset = position - nearest;
  return nearest + (Math.sign(offset) * Math.abs(2 * offset) ** 2.4) / 2;
}

/* -------------------------------------------------------------------- scene */

function Ribbon() {
  const projects = useStore((state) => state.projects);
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const placed = useRef<Group>(null);
  const turned = useRef<Group>(null);
  const front = useRef<Group>(null);
  const tape = useRef<Mesh>(null);
  const titles = useRef<(Group | null)[]>([]);
  const scroll = useRef({ y: -1, still: 0 });
  const light = useMemo(() => [new Spring(0, 50, 13), new Spring(0, 50, 13)], []);
  const behind = useMemo(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }), []);

  const names = projects.map((project) => project.title).join('\n');
  const built = useMemo(() => {
    const list = names.split('\n');
    const materials = buildMaterials();
    return {
      ...materials,
      titles: list.map((name, i) => buildTitle(name, i, materials.label)),
      tape: patch(-OVERRUN, list.length - 1 + OVERRUN, TAPE, RADIUS - 0.004, false),
    };
  }, [names]);

  useEffect(
    () => () => {
      built.tape.dispose();
      built.glass.dispose();
      built.inside.dispose();
      for (const title of built.titles) {
        for (const part of Object.values(title)) part.dispose();
      }
    },
    [built],
  );
  useEffect(() => () => behind.dispose(), [behind]);

  useEffect(() => {
    const raycaster = new Raycaster();
    const point = new Vector2();
    motion.wakeRibbon = invalidate;
    motion.pick = (clientX, clientY) => {
      if (!tape.current) return null;
      const box = canvas.getBoundingClientRect();
      point.set(
        ((clientX - box.left) / box.width) * 2 - 1,
        -((clientY - box.top) / box.height) * 2 + 1,
      );
      raycaster.setFromCamera(point, camera);
      const [hit] = raycaster.intersectObject(tape.current, false);
      const stop = hit?.uv ? Math.round(hit.uv.x) : -1;
      return stop >= 0 && stop < built.titles.length ? stop : null;
    };
    const shine = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      light[0].target = (event.clientX / innerWidth) * 2 - 1;
      light[1].target = (event.clientY / innerHeight) * 2 - 1;
      const { top, bottom } = canvas.getBoundingClientRect();
      if (bottom > 0 && top < innerHeight) invalidate();
    };
    addEventListener('pointermove', shine, { passive: true });
    invalidate();
    return () => {
      motion.wakeRibbon = () => {};
      motion.pick = null;
      removeEventListener('pointermove', shine);
    };
  }, [camera, canvas, invalidate, built, light]);

  /* A priority above 0: this callback draws the frame itself, in two passes. */
  useFrame(({ gl, scene, size }, delta) => {
    const section = document.getElementById('projects-section');
    const anchor = measureAnchor('ribbon', canvas, size.height);
    if (!section || !anchor || !placed.current || !turned.current || !front.current) return;
    const dt = Math.min(delta, 1 / 30);
    const last = built.titles.length - 1;
    const { turn } = motion;
    const { uniforms } = built;

    const s = scroll.current;
    s.still = scrollY === s.y ? s.still + dt : 0;
    s.y = scrollY;

    if (motion.drag) {
      turn.jump(motion.drag.position);
    } else {
      /* Once scrolling stops, the nearest title finishes its turn. The page
         itself is never moved. */
      const at = progressOf(section) * last;
      turn.target = s.still > 0.16 ? Math.round(at) : settle(at);
      turn.step(dt);
      if (s.still <= 0.16 || !turn.settled) invalidate();
    }
    setIfChanged('activeProject', clamp(Math.round(turn.value), 0, last));
    for (const axis of light) axis.step(dt);
    if (light.some((axis) => !axis.settled)) invalidate();

    placed.current.position.set(anchor.x, anchor.y, 0);
    placed.current.scale.setScalar(anchor.width);
    turned.current.rotation.y = -turn.value * STEP;
    turned.current.position.y = turn.value * RISE;

    /* The space the layout gives decides where the ribbon dissolves. */
    const reach = anchor.height / anchor.width / 2 - TAPE / 2;
    uniforms.uReach.value = reach;
    uniforms.uTurn.value = turn.value;
    uniforms.uLight.value.set(light[0].value, light[1].value);
    uniforms.uDepth.value.set(CAMERA.z, CAMERA.z + anchor.width * RADIUS * 2.1);

    built.titles.forEach((title, i) => {
      const [print, lifted] = titles.current[i]?.children ?? [];
      if (!print || !lifted) return;
      const away = Math.abs(i - turn.value);
      const apart = easeInOut(clamp(1 - away * 1.6));
      const out = 0.002 + apart * 0.1;
      lifted.position.set(Math.sin(i * STEP) * out, apart * 0.02, Math.cos(i * STEP) * out);
      lifted.visible = apart > 0.01;
      const shown = Math.min(1, apart * 2.5);
      title.lifted.opacity = shown;
      title.label.uniforms.uOpacity.value = shown;
      title.print.opacity = clamp((reach - away * RISE) / FADE) * (1 - shown * 0.8);
      print.visible = title.print.opacity > 0.01;
    });

    /* First what the glass will look through, then the picture. */
    const width = gl.domElement.width;
    const height = gl.domElement.height;
    if (behind.width !== width || behind.height !== height) behind.setSize(width, height);
    uniforms.uSize.value.set(width, height);
    uniforms.uBehind.value = null;
    front.current.visible = false;
    gl.setRenderTarget(behind);
    gl.setClearColor(uniforms.uGround.value, 1);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.setClearColor(0, 0);
    front.current.visible = true;
    uniforms.uBehind.value = behind.texture;
    gl.render(scene, camera);
  }, 1);

  return (
    <group ref={placed} rotation={[0.16, 0, LEAN]}>
      <group position-z={-RADIUS}>
        <group ref={turned}>
          <mesh geometry={built.tape} material={built.inside} />
          <group ref={front}>
            <mesh ref={tape} geometry={built.tape} material={built.glass} renderOrder={1} />
            {built.titles.map((title, i) => (
              <group key={i} ref={(node) => void (titles.current[i] = node)}>
                <mesh geometry={title.geometry} material={title.print} renderOrder={2} />
                <group visible={false}>
                  <mesh geometry={title.labelGeometry} material={title.label} renderOrder={3} />
                  <mesh geometry={title.geometry} material={title.lifted} renderOrder={4} />
                </group>
              </group>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

export default function RibbonScene() {
  return (
    <Stage>
      <Ribbon />
    </Stage>
  );
}
