import { useEffect, useRef } from 'react';
import { clamp, easeInOut, mix, Spring } from '../lib/math';
import { frameLoop } from '../lib/scroll';
import { CAMERA, POSE } from '../scene/pose';
import { useStore } from '../store';
import { Hero } from './Hero';

/* The flat name: distance between layers in stage heights, and a slight turn, so
   every layer shows on the same side. */
const REST = { gap: 0.02, x: 0.05, y: -0.085 };
const OPEN = { gap: 0.15, size: 0.66 }; // the same name, lying down and apart
const TRAVEL = 0.92; // scroll that takes the name to the header, in screens

/*
 * There is one name on the page. It starts as the title, comes apart as you
 * scroll, then closes up and flies to the header, where both words land exactly
 * on the mark. The header shows its own copy only from that moment on, and
 * gives it back on the way up.
 */
export function Opening() {
  const full = useStore((state) => state.mode === 'full');
  const pile = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const name = pile.current!;
    const brand = document.getElementById('brand')!;
    const dock = (state: 'away' | 'near' | 'docked') => {
      if (brand.dataset.state !== state) brand.dataset.state = state;
    };

    if (!full) {
      const { stop } = frameLoop(() => {
        dock(name.getBoundingClientRect().bottom < brand.offsetHeight ? 'docked' : 'away');
        return false;
      });
      return stop;
    }

    const room = name.closest<HTMLElement>('.hero__stage')!;
    const home = name.parentElement!;
    const layers = [...name.children] as HTMLElement[];
    const [first, second] = layers[0].children as unknown as HTMLElement[];
    const marks = brand.querySelectorAll<HTMLElement>('.brand__word');
    const goal = () => clamp(scrollY / (innerHeight * TRAVEL));

    const travel = new Spring(goal(), 150, 25);
    const tiltX = new Spring(0, 60, 13); // pointer, -1 to 1
    const tiltY = new Spring(0, 60, 13);
    const pieces = new Spring(travel.value < 0.02 ? 1 : 0, 34, 10.5);
    pieces.target = 0;
    const springs = [travel, tiltX, tiltY, pieces];

    const { wake, stop } = frameLoop((dt) => {
      travel.target = goal();
      springs.forEach((spring) => spring.step(dt));
      const at = clamp(travel.value);
      document.documentElement.classList.toggle('is-scrolled', at > 0.04);

      const landed = at > 0.998;
      dock(landed ? 'docked' : at > 0.8 ? 'near' : 'away');
      room.style.visibility = landed ? 'hidden' : 'visible';
      if (landed) return springs.some((spring) => !spring.settled);

      const height = room.offsetHeight;
      const fly = easeInOut(clamp((at - 0.34) / 0.66));
      const fold = easeInOut(clamp(at / 0.42)) * (1 - easeInOut(clamp((at - 0.42) / 0.5)));
      const rest = 1 - Math.max(fold, fly);
      const loose = pieces.value * rest;

      /* The mark, measured in the type size of the title. */
      const [from, to] = [marks[0], marks[1]].map((mark) => mark.getBoundingClientRect());
      const landing = from.width / first.offsetWidth;
      const besideX = first.offsetLeft + (to.left - from.left) / landing - second.offsetLeft;
      const besideY = first.offsetTop - second.offsetTop;

      const middleX = name.offsetWidth / 2;
      const middleY = name.offsetHeight / 2;
      const homeX = home.offsetLeft + middleX;
      const homeY = home.offsetTop + middleY;
      const landX = from.left - homeX - landing * (first.offsetLeft - middleX);
      const landY = from.top - homeY - landing * (first.offsetTop - middleY);
      const openX = room.offsetWidth / 2 - homeX;
      const openY = height * 0.5 - homeY;

      const size = mix(mix(1, OPEN.size, fold), landing, fly);
      const aside = -0.016 * name.offsetWidth * rest; // the resting turn pushes it right
      const x = mix(openX * fold + aside, landX, fly);
      const y = mix(openY * fold, landY, fly);
      const turnX =
        POSE.x * clamp(fold + loose * 0.5) + REST.x * rest + tiltY.value * (-0.13 * rest - 0.07 * fold);
      const turnY = (REST.y + tiltX.value * 0.17) * rest;
      const turnZ = POSE.z * (fold + loose * 0.16) - tiltX.value * 0.1 * fold;

      room.style.perspective = `${height * CAMERA.perspective}px`;
      name.style.transform =
        `translate3d(${x}px, ${y}px, 0) scale3d(${size}, ${size}, ${size}) ` +
        `rotateX(${turnX}rad) rotateY(${turnY}rad) rotateZ(${turnZ}rad)`;
      layers.forEach((layer, i) => {
        const flat = -i * (REST.gap * rest + loose * 0.24);
        layer.style.transform = `translateZ(${(flat + (1 - i) * OPEN.gap * fold) * height}px)`;
        if (i > 0) layer.style.opacity = String(1 - clamp((fly - 0.82) / 0.16));
        (layer.children[1] as HTMLElement).style.transform =
          `translate3d(${besideX * fly}px, ${besideY * fly}px, 0)`;
      });
      return springs.some((spring) => !spring.settled);
    });

    const lean = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || scrollY > innerHeight) return;
      tiltX.target = (event.clientX / innerWidth) * 2 - 1;
      tiltY.target = (event.clientY / innerHeight) * 2 - 1;
      wake();
    };
    const level = () => {
      tiltX.target = tiltY.target = 0;
      wake();
    };
    addEventListener('pointermove', lean, { passive: true });
    document.documentElement.addEventListener('pointerleave', level);

    return () => {
      stop();
      removeEventListener('pointermove', lean);
      document.documentElement.removeEventListener('pointerleave', level);
      document.documentElement.classList.remove('is-scrolled');
      for (const layer of layers) layer.children[1].removeAttribute('style');
      for (const node of [room, name, ...layers]) node.removeAttribute('style');
    };
  }, [full]);

  return (
    <div className="opening" id="opening">
      <Hero name={pile} />
      <span className="mark" id="about" />
    </div>
  );
}
