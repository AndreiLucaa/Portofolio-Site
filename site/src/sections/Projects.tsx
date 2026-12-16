import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Project } from '../data/projects';
import { external } from '../lib/external';
import { useLens } from '../lib/glass';
import { clamp } from '../lib/math';
import { scrollToProgress } from '../lib/scroll';
import { RibbonScene } from '../scene';
import { motion, useStore, type View } from '../store';
import { Heading } from './Heading';
import { Marker } from './Marker';
import { LANDING } from './Stack';

const SCROLL_PER_PROJECT = 40; // vh

const month = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });

const SYNC_TEXT = {
  loading: 'Checking GitHub for updates…',
  synced: 'Up to date with GitHub.',
  saved: 'Saved copy, GitHub is not answering.',
};

export function goToProject(index: number, behavior: ScrollBehavior = 'smooth') {
  const { projects, view } = useStore.getState();
  const target = clamp(index, 0, projects.length - 1);
  if (view === 'ribbon') {
    const section = document.getElementById('projects-section')!;
    scrollToProgress(section, target / (projects.length - 1), behavior);
  } else {
    document.querySelectorAll('.project')[target]?.scrollIntoView({ behavior, block: 'start' });
  }
}

/* Marks the *measured* part of a highlight. */
const Highlight = ({ text, delay }: { text: string; delay: number }) =>
  text.split('*').map((part, i) => (i % 2 ? <Marker key={i} delay={delay}>{part}</Marker> : part));

function ProjectBody({ project }: { project: Project }) {
  const loading = useStore((state) => state.sync === 'loading');
  const updated = `Updated ${month.format(new Date(project.pushed))}`;
  return (
    <>
      <h3 className="project__title">{project.title}</h3>
      <ul className="project__highlights">
        {project.highlights.map((text, i) => (
          <li key={text}>
            <Highlight text={text} delay={220 + i * 380} />
          </li>
        ))}
      </ul>
      <ul className="project__facts">
        {project.tags.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>
      <div className="project__links">
        {project.live && (
          <a
            className="link"
            href={project.live}
            aria-label={`${project.title}, live site`}
            {...external}
          >
            Live site
          </a>
        )}
        <a
          className="link"
          href={`https://github.com/${project.repo}`}
          aria-label={`${project.title} on GitHub`}
          {...external}
        >
          GitHub
        </a>
        <span className={loading ? 'is-loading' : ''}>
          {updated}
        </span>
      </div>
    </>
  );
}

/* Drag and swipe. While held, the ribbon follows the pointer one to one. On
   release the page scroll moves to the landing title and a spring catches up. */
function DragSurface() {
  const press = useRef<null | {
    id: number;
    x: number;
    from: number;
    moved: boolean;
    samples: { t: number; position: number }[];
  }>(null);
  const justDragged = useRef(false);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (press.current || !event.isPrimary || event.button !== 0) return;
    press.current = { id: event.pointerId, x: event.clientX, from: 0, moved: false, samples: [] };
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const held = press.current;
    const surface = event.currentTarget;
    if (!held) {
      if (event.pointerType === 'mouse') {
        const over = motion.pick?.(event.clientX, event.clientY) ?? null;
        surface.classList.toggle('is-over-title', over !== null);
      }
      return;
    }
    if (event.pointerId !== held.id) return;
    const dx = event.clientX - held.x;
    if (!held.moved) {
      if (Math.abs(dx) < 6) return;
      held.moved = true;
      held.x = event.clientX; // start from here, without a jump
      held.from = motion.turn.value;
      surface.setPointerCapture(held.id);
      surface.classList.add('is-dragging');
      return;
    }
    const unit = surface.querySelector<HTMLElement>('[data-anchor="ribbon"]')!.offsetWidth;
    const end = useStore.getState().projects.length - 1;
    let position = held.from - dx / (unit * 0.9);
    if (position < 0) position *= 0.25;
    if (position > end) position = end + (position - end) * 0.25;
    motion.drag = { position };
    motion.wakeRibbon();
    held.samples.push({ t: event.timeStamp, position });
    if (held.samples.length > 6) held.samples.shift();
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    const held = press.current;
    if (!held || event.pointerId !== held.id) return;
    press.current = null;
    event.currentTarget.classList.remove('is-dragging');
    if (!held.moved) return;
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false));
    const position = motion.drag?.position ?? motion.turn.value;
    motion.drag = null;
    motion.wakeRibbon();
    const first = held.samples[0];
    const last = held.samples.at(-1);
    const fresh = last && event.timeStamp - last.t < 80 && last.t > first.t;
    const velocity = fresh ? ((last.position - first.position) / (last.t - first.t)) * 1000 : 0;
    motion.turn.velocity = velocity;
    goToProject(Math.round(position + velocity * 0.18), 'instant');
  };

  /* The front title opens its project. Any other title comes to the front. */
  const click = (event: React.MouseEvent) => {
    if (justDragged.current) return;
    const index = motion.pick?.(event.clientX, event.clientY) ?? null;
    if (index === null) return;
    const { projects, activeProject } = useStore.getState();
    if (index !== activeProject) return goToProject(index);
    const { live, repo } = projects[index];
    window.open(live ?? `https://github.com/${repo}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="ribbon"
      aria-hidden="true"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={click}
    >
      <div className="ribbon__anchor" data-anchor="ribbon" />
    </div>
  );
}

const Arrow = ({ flip = false }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={flip ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} />
  </svg>
);

export function Projects() {
  const { mode, projects, view, activeProject, sync } = useStore();
  const ribbon = view === 'ribbon';
  const toggle = useLens<HTMLDivElement>({ depth: 12, strength: 16 });
  const stepper = useLens<HTMLDivElement>({ depth: 14, strength: 20 });
  const last = projects.length - 1;

  const choose = (next: View) => {
    if (next === view) return;
    const keep = useStore.getState().activeProject;
    useStore.setState({ view: next });
    requestAnimationFrame(() => {
      if (next === 'ribbon') goToProject(keep, 'instant');
      else document.getElementById('projects')!.scrollIntoView({ behavior: 'instant' });
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!ribbon || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    goToProject(activeProject + step, 'instant');
  };

  return (
    <section
      data-view={view}
      className={`projects ${ribbon ? 'is-ribbon' : ''}`}
      id="projects-section"
      aria-labelledby="projects-title"
      style={
        ribbon
          ? {
              height: `${100 + LANDING + last * SCROLL_PER_PROJECT}vh`,
              marginTop: `${-100 - LANDING}vh`, // it waits under the last level of the stack
            }
          : undefined
      }
    >
      <div className="projects__stage" onKeyDown={onKeyDown}>
        <div className="projects__head">
          <Heading id="projects-title">Projects</Heading>
          {mode === 'full' && (
            <div
              className="views glass"
              role="group"
              aria-label="Project view"
              data-view={view}
              ref={toggle}
            >
              {(['ribbon', 'list'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={view === name}
                  onClick={() => choose(name)}
                >
                  {name === 'ribbon' ? 'Ribbon' : 'List'}
                </button>
              ))}
            </div>
          )}
        </div>

        {ribbon ? (
          <>
            <RibbonScene />
            <DragSurface />
            <div className="projects__panel">
              {/* Keyed, so each project fades in as its title reaches the front. */}
              <article className="project" key={projects[activeProject].repo}>
                <ProjectBody project={projects[activeProject]} />
              </article>
              {/* aria-disabled, so keyboard focus is not lost at either end. */}
              <div className="stepper glass" ref={stepper}>
                <button
                  type="button"
                  aria-label="Previous project"
                  aria-disabled={activeProject === 0}
                  onClick={() => goToProject(activeProject - 1)}
                >
                  <Arrow flip />
                </button>
                <button
                  type="button"
                  aria-label="Next project"
                  aria-disabled={activeProject === last}
                  onClick={() => goToProject(activeProject + 1)}
                >
                  <Arrow />
                </button>
                <span>
                  {activeProject + 1} of {projects.length}
                </span>
              </div>
            </div>
          </>
        ) : (
          <ol className="project-list">
            {projects.map((project) => (
              <li className="project" key={project.repo}>
                <ProjectBody project={project} />
              </li>
            ))}
          </ol>
        )}

        <p className="sync" data-state={sync} role="status">
          {SYNC_TEXT[sync]}
        </p>
      </div>
      <span className="mark" id="projects" style={ribbon ? { top: `${LANDING}vh` } : undefined} />
    </section>
  );
}
