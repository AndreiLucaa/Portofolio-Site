import { clamp } from './math';

/* Sections that scroll behind a sticky first child. If the section has a mark,
   its travel starts there. */
const parts = (section: HTMLElement) => {
  const stage = section.firstElementChild as HTMLElement;
  const lead = section.querySelector<HTMLElement>(':scope > .mark')?.offsetTop ?? 0;
  /* A stage may reach past the screen, with a negative margin to match. */
  const height = stage.offsetHeight + parseFloat(getComputedStyle(stage).marginBottom);
  return {
    top: section.getBoundingClientRect().top + lead,
    travel: section.offsetHeight - height - lead,
  };
};

/* How far the section has travelled behind its stage, 0 to 1. */
export function progressOf(section: HTMLElement) {
  const { top, travel } = parts(section);
  return travel > 0 ? clamp(-top / travel) : 0;
}

export function scrollToProgress(
  section: HTMLElement,
  progress: number,
  behavior: ScrollBehavior = 'smooth',
) {
  const { top, travel } = parts(section);
  scrollTo({ top: top + scrollY + travel * progress, behavior });
}

/* One frame loop per figure. It sleeps until the page scrolls or resizes, and
   runs for as long as `draw` says that something still moves. */
export function frameLoop(draw: (dt: number) => boolean) {
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    frame = 0;
    if (draw(dt)) frame = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    frame ||= requestAnimationFrame(tick);
  };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  wake();
  const stop = () => {
    cancelAnimationFrame(frame);
    removeEventListener('scroll', wake);
    removeEventListener('resize', wake);
  };
  return { wake, stop };
}
