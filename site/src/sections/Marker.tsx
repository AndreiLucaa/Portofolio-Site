import { useEffect, useRef } from 'react';

const SVG = 'http://www.w3.org/2000/svg';
const TIP = -0.21; // slant of the pen's chisel tip

/* Small steady "errors" of the hand: the same text is always marked the same. */
function handOf(text: string) {
  let seed = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, 7);
  return (size: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) | 0;
    return (((seed >>> 16) & 1023) / 511.5 - 1) * size;
  };
}

/*
 * Text marked with a highlighter. Each line gets two overlapping strokes, so
 * the edges and ends are a little uneven. A single value, --drawn, moves the
 * pen and changes the colour of the letters under it; see the stylesheet.
 */
export function Marker({ children, delay = 0 }: { children: string; delay?: number }) {
  const mark = useRef<HTMLElement>(null);
  const ink = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const element = mark.current!;
    const svg = ink.current!;

    const draw = () => {
      const origin = svg.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(element).fontSize);
      const lines = [...element.getClientRects()].filter((line) => line.width > 1);
      const total = lines.reduce((sum, line) => sum + line.width, 0);
      const hand = handOf(children);
      let done = 0;
      svg.replaceChildren(
        ...lines.flatMap((line) => {
          const from = done / total;
          done += line.width;
          const left = line.left - origin.left;
          const right = left + line.width;
          const middle = line.top - origin.top + line.height / 2;
          return [-0.24, 0.24].map((side) => {
            const y = () => middle + (side + hand(0.035)) * em;
            const path = document.createElementNS(SVG, 'path');
            const start = `${left - (0.13 + hand(0.06)) * em} ${y()}`;
            const end = `${right + (0.09 + hand(0.05)) * em} ${y()}`;
            path.setAttribute('d', `M${start}Q${(left + right) / 2} ${y()} ${end}`);
            path.setAttribute('transform', `matrix(1 0 ${TIP} 1 ${-TIP * middle} 0)`);
            path.setAttribute('pathLength', '1');
            path.setAttribute('stroke-width', String(0.78 * em));
            path.style.setProperty('--from', String(from));
            path.style.setProperty('--to', String(done / total));
            return path;
          });
        }),
      );
      element.style.setProperty('--time', `${Math.min(950, 380 + (total / em) * 26)}ms`);
    };

    const resized = new ResizeObserver(draw);
    resized.observe(element.parentElement!);
    document.fonts.ready.then(() => svg.isConnected && draw());

    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add('is-drawn');
        seen.disconnect();
      },
      { threshold: 0.9, rootMargin: '0px 0px -10% 0px' },
    );
    seen.observe(element);
    return () => {
      resized.disconnect();
      seen.disconnect();
    };
  }, [children]);

  return (
    <mark className="marker" ref={mark} style={{ transitionDelay: `${delay}ms` }}>
      <svg ref={ink} aria-hidden="true" />
      {children}
    </mark>
  );
}
