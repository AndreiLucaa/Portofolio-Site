import { useEffect, useRef, type CSSProperties } from 'react';
import { useLens } from '../lib/glass';
import { drawWord, fontOf, setWord, viewsFrom, type Word } from '../lib/letters';
import { clamp, mix, Spring } from '../lib/math';
import { palette } from '../lib/palette';
import { frameLoop, progressOf, scrollToProgress } from '../lib/scroll';
import { useStore } from '../store';
import { Heading } from './Heading';

type Colour = keyof typeof palette;

/* From the top of the machine to the bottom. Each level is written inside a
   letter of the one above, so `ink` is always the ground of the next. */
const LEVELS: { name: string; ground: Colour; ink: Colour; text: string; tools: string[] }[] = [
  {
    name: 'Screens',
    ground: 'ground',
    ink: 'type',
    text: 'What people touch. A code editor in the browser, a feed for referees, a garden monitor on a watch.',
    tools: ['React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Vite', 'Kotlin', 'Android SDK', 'WearOS'],
  },
  {
    name: 'Agents',
    ground: 'type',
    ink: 'ground',
    text: 'Language models with a job to do. They call tools, search private documents and drive a browser.',
    tools: ['Python', 'Gemini', 'OpenAI API', 'MCP', 'ChromaDB', 'Selenium'],
  },
  {
    name: 'Servers',
    ground: 'ground',
    ink: 'pop',
    text: 'The rules behind the screen. Who may see what, where each message goes, what the database keeps.',
    tools: ['C#', 'ASP.NET', 'Node.js', 'Java', 'SQL', 'Docker'],
  },
  {
    name: 'Memory',
    ground: 'pop',
    ink: 'ground',
    text: 'The bottom of it all. A million blocks of storage, managed by hand in x86 Assembly.',
    tools: ['C++', 'Assembly x86', 'Rust', 'RISC-V', 'CMake', 'Shell'],
  },
];

const LAST = LEVELS.length - 1;
const LEVEL_SCROLL = 120; // vh for each level
const REST = 0.3; // share of it in which the level stays still
const DRIFT = 0.012; // how far it sinks while still
const REVEAL = [0.26, 0.74]; // part of the fall in which the next word comes up
const OPENS = 0.14; // part of the last fall after which the projects show

/* The last fall ends in the projects, which wait under it for this long. */
export const LANDING = LEVEL_SCROLL * (1 - REST); // vh

/* Scroll position, in levels, to depth. */
function depthAt(position: number) {
  const level = Math.min(LAST, Math.floor(position));
  const share = position - level;
  const fall = clamp((share - REST) / (1 - REST));
  return level + mix((1 - Math.cos(fall * Math.PI)) / 2, share, DRIFT);
}

export function Stack() {
  const full = useStore((state) => state.mode === 'full');
  const ribbon = useStore((state) => state.view === 'ribbon');
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gauge = useLens<HTMLDivElement>({ depth: 14, strength: 24 });

  useEffect(() => {
    if (!full) return;
    const ctx = canvas.current!.getContext('2d')!;
    const stage = canvas.current!.parentElement!;
    const space = stage.querySelector<HTMLElement>('.fall__space')!;
    const copies = [...stage.querySelectorAll<HTMLElement>('.level')];
    const heading = stage.querySelector<HTMLElement>('.fall__heading')!;
    const marks = [...gauge.current!.querySelectorAll('button')];
    const bead = gauge.current!.querySelector<HTMLElement>('.gauge__bead')!;
    const toned = [
      document.getElementById('brand')!,
      document.querySelector<HTMLElement>('.bar__nav')!,
      gauge.current!,
    ];

    const depth = new Spring(0, 130, 23);
    let words: Word[] = [];
    let size = { width: 0, height: 0 };
    let dirty = true;
    let started = false;
    let scroll = { y: -1, still: 0 };
    let alive = true;

    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = stage;
      const ratio = Math.min(devicePixelRatio, 2);
      size = { width, height };
      canvas.current!.width = Math.round(width * ratio);
      canvas.current!.height = Math.round(height * ratio);
      const box = {
        x: space.offsetLeft,
        y: space.offsetTop,
        width: space.offsetWidth,
        height: space.offsetHeight,
      };
      words = LEVELS.map(({ name }) => setWord(name, box, width / height));
      dirty = true;
    };

    /* Which of the three colours is at this point of the screen? */
    const colourAt = (x: number, y: number, level: number, views: ReturnType<typeof viewsFrom>) => {
      let colour = LEVELS[level].ground;
      for (const [i, view] of views.entries()) {
        if (!words[level + i].inkAt((x - view.x) / view.scale, (y - view.y) / view.scale)) break;
        colour = LEVELS[level + i].ink;
      }
      return colour;
    };

    /* Phones tint their own bars with the colour behind the page. */
    const tint = (colour: string) => {
      const { style } = document.documentElement;
      if (tinted !== colour) style.backgroundColor = tinted = colour;
    };
    let tinted = '';

    const clearTones = () => {
      toned.forEach((pane) => pane.removeAttribute('data-tone'));
      tint('');
    };

    const { wake, stop } = frameLoop((dt) => {
      if (!words.length) return false;
      const box = section.current!.getBoundingClientRect();
      const near = box.top < innerHeight && box.bottom > 0;
      const goal = depthAt(progressOf(section.current!) * LEVELS.length);
      if (!started || !near) depth.jump(goal);
      started = true;

      /* If scrolling stops in mid fall, the nearest level pulls the view in.
         The page itself is never moved. */
      scroll = { y: scrollY, still: scrollY === scroll.y ? scroll.still + dt : 0 };
      const nearest = Math.round(goal);
      const falling = Math.abs(goal - nearest) > DRIFT + 0.01;
      depth.target = scroll.still > 0.18 && falling ? nearest : goal;
      const before = depth.value;
      depth.step(dt);
      const moving = !depth.settled || (falling && scroll.still <= 0.18);

      const at = clamp(depth.value, 0, LEVELS.length);
      const through = at > LEVELS.length - 0.002;
      stage.style.visibility = through ? 'hidden' : 'visible';
      const page = document.documentElement.classList;
      page.toggle('is-falling', near && !through);
      page.toggle('is-covered', near && at < LAST + OPENS);
      if (!near || through) {
        clearTones();
        return near && moving;
      }

      const level = Math.min(LAST, Math.floor(at));
      const t = at - level;
      const views = viewsFrom(words, level, t, size.width);

      if (dirty || before !== depth.value) {
        dirty = false;
        const ratio = canvas.current!.width / size.width;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = palette[LEVELS[level].ground];
        ctx.fillRect(0, 0, canvas.current!.width, canvas.current!.height);
        /* The next word stays behind its edge until the fall is under way, so
           a level at rest shows only itself. */
        const rise = clamp((t - REVEAL[0]) / (REVEAL[1] - REVEAL[0]));
        views.slice(0, 2).forEach((view, i) => {
          ctx.setTransform(view.scale * ratio, 0, 0, view.scale * ratio, view.x * ratio, view.y * ratio);
          ctx.fillStyle = palette[LEVELS[level + i].ink];
          drawWord(ctx, words[level + i], i === 0 ? 1 : 1 - (1 - rise) ** 3);
        });
        /* The last word is cut out, and the projects show through it. */
        if (level === LAST && ribbon) {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.globalAlpha = clamp((t - OPENS) / 0.2);
          drawWord(ctx, words[LAST]);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }

        /* The texts belong to their level, so they move with it. */
        copies.forEach((copy, i) => {
          const away = at - i;
          const shown = away < 0 ? clamp(1 + away / 0.14) : clamp(1 - (away - DRIFT) / 0.1);
          copy.style.visibility = shown > 0 ? 'visible' : 'hidden';
          copy.style.opacity = String(shown);
          copy.toggleAttribute('data-here', away > -0.06 && away < 0.5);
          if (shown === 0) return;
          const { x, y, scale } =
            away < 0
              ? viewsFrom(words, i - 1, 1 + away, size.width)[1]
              : viewsFrom(words, i, away - DRIFT, size.width)[0];
          copy.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
          if (i === 0) heading.style.transform = copy.style.transform;
        });
        heading.style.opacity = copies[0].style.opacity;
        heading.style.visibility = copies[0].style.visibility;

        const left = (clamp(at, 0, LAST) / LEVELS.length) * 100;
        bead.style.clipPath = `inset(0 ${100 - 100 / LEVELS.length - left}% 0 ${left}% round 99px)`;
        const current = Math.min(LAST, Math.round(at));
        marks.forEach((mark, i) => {
          if (i === current) mark.setAttribute('aria-current', 'step');
          else mark.removeAttribute('aria-current');
        });
        gauge.current!.style.opacity = String(1 - clamp((at - LAST - DRIFT) / 0.1));
      }

      const origin = stage.getBoundingClientRect();
      for (const pane of toned) {
        const { left, width, top, height } = pane.getBoundingClientRect();
        const y = top + height / 2 - origin.top;
        const votes = { ground: 0, type: 0, pop: 0 };
        for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          votes[y < 0 ? 'ground' : colourAt(left + width * share, y, level, views)]++;
        }
        const tone = (Object.keys(votes) as Colour[]).reduce((a, b) => (votes[b] > votes[a] ? b : a));
        if (pane.dataset.tone !== tone) pane.dataset.tone = tone;
      }
      /* Not once the projects show: that colour is their background. */
      tint(at < LAST + OPENS ? palette[toned[0].dataset.tone as Colour] : '');
      return moving;
    });

    const observer = new ResizeObserver(() => {
      if (stage.offsetWidth === size.width && stage.offsetHeight === size.height) return;
      measure();
      wake();
    });
    document.fonts.load(fontOf(100), 'Screens').finally(() => {
      if (alive) observer.observe(stage);
    });

    return () => {
      alive = false;
      stop();
      observer.disconnect();
      clearTones();
      document.documentElement.classList.remove('is-falling', 'is-covered');
      stage.removeAttribute('style');
      heading.removeAttribute('style');
      for (const { style } of copies) style.transform = style.opacity = style.visibility = '';
    };
  }, [full, ribbon, gauge]);

  const goTo = (level: number) =>
    scrollToProgress(section.current!, (level + REST / 2) / LEVELS.length);

  return (
    <section
      className="fall"
      id="stack"
      ref={section}
      aria-labelledby="stack-title"
      style={full ? { height: `${LEVELS.length * LEVEL_SCROLL + 100}vh` } : undefined}
    >
      <div className="fall__stage">
        {full && <canvas ref={canvas} aria-hidden="true" />}
        <div className="fall__heading">
          <Heading id="stack-title">What I build</Heading>
        </div>
        <div className="fall__space" aria-hidden="true" />
        <ol className="fall__levels">
          {LEVELS.map(({ name, ink, text, tools }) => (
            <li
              className="level"
              key={name}
              style={full ? ({ color: palette[ink] } as CSSProperties) : undefined}
            >
              <h3 className="level__name">{name}</h3>
              <p>{text}</p>
              <ul className="level__tools">
                {tools.map((tool, n) => (
                  <li key={tool} style={{ '--n': n } as CSSProperties}>
                    {tool}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        {full && (
          <div className="gauge glass" ref={gauge} role="group" aria-label="Level">
            {LEVELS.map(({ name }, i) => (
              <button key={name} type="button" onClick={() => goTo(i)}>
                {name}
              </button>
            ))}
            {/* The same labels in the colours of the bead, seen only inside it. */}
            <span className="gauge__bead" aria-hidden="true">
              {LEVELS.map(({ name }) => (
                <span key={name}>{name}</span>
              ))}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
