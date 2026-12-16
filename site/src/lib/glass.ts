import { useEffect, useRef } from 'react';
import { clamp } from './math';

/* Only Chromium can bend what is behind an element. Others get the same glass
   without the bend: tint, blur, rim and light come from the stylesheet. */
const canBend =
  /Chrome\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#lens)');

const SVG = 'http://www.w3.org/2000/svg';
let count = 0;

/* Red and green say how far each pixel looks sideways and up. The middle of
   the pane is clear; towards the rim it curves, so it looks inwards. */
function drawMap(width: number, height: number, radius: number, depth: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const r = Math.min(radius, width / 2, height / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - r);
      const qy = Math.abs(py) - (height / 2 - r);
      const corner = qx > 0 && qy > 0;
      const reach = corner ? Math.hypot(qx, qy) : Math.max(qx, qy);
      const nx = corner ? (qx / reach) * Math.sign(px) : qx > qy ? Math.sign(px) : 0;
      const ny = corner ? (qy / reach) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
      const t = clamp(1 - (r - reach) / depth);
      const bend = 1 - Math.sqrt(1 - t * t);
      const i = (y * width + x) * 4;
      image.data[i] = 127.5 - nx * bend * 127.5;
      image.data[i + 1] = 127.5 - ny * bend * 127.5;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/* Turns an element with the class "glass" into a lens. */
export function useLens<T extends HTMLElement>({ depth = 16, strength = 26 } = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!canBend || !element) return;
    const id = `lens-${++count}`;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'lens-defs');
    svg.setAttribute('aria-hidden', 'true');
    document.body.append(svg);

    const observer = new ResizeObserver(() => {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      if (!width || !height) return;
      const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      const map = drawMap(width, height, radius, depth);
      svg.innerHTML =
        `<filter id="${id}" x="0" y="0" width="${width}" height="${height}" ` +
        `filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
        `<feImage href="${map}" x="0" y="0" width="${width}" height="${height}" result="map"/>` +
        `<feDisplacementMap in="SourceGraphic" in2="map" scale="${strength * 2}" ` +
        `xChannelSelector="R" yChannelSelector="G"/></filter>`;
      element.style.setProperty('--lens', `url(#${id})`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      svg.remove();
      element.style.removeProperty('--lens');
    };
  }, [depth, strength]);

  return ref;
}

/* Light that follows the pointer across glass and buttons. */
export function followPointer() {
  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const pane = (event.target as Element).closest?.<HTMLElement>('.glass, .button');
      if (!pane) return;
      const box = pane.getBoundingClientRect();
      pane.style.setProperty('--mx', `${event.clientX - box.left}px`);
      pane.style.setProperty('--my', `${event.clientY - box.top}px`);
    },
    { passive: true },
  );
}
