import { useEffect, useState } from 'react';
import { useLens } from '../lib/glass';
import { useStore } from '../store';

const LINKS = [
  ['stack', 'Stack'],
  ['projects', 'Projects'],
  ['career', 'Experience'],
  ['contact', 'Contact'],
] as const;

const IDS = ['about', ...LINKS.map(([id]) => id)];

export function Nav() {
  const [current, setCurrent] = useState('about');
  const [onAccent, setOnAccent] = useState(false);
  const { mode, view } = useStore();
  const links = useLens<HTMLElement>();
  const plate = useLens<HTMLSpanElement>();

  /* The current section is the last one whose start has passed mid screen. */
  useEffect(() => {
    let frame = 0;
    const topOf = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;
    const read = () => {
      frame = 0;
      setCurrent(IDS.findLast((id) => topOf(id) <= innerHeight * 0.5) ?? 'about');
      setOnAccent(topOf('contact') <= 2);
    };
    const ask = () => void (frame ||= requestAnimationFrame(read));
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    ask();
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [mode, view]);

  return (
    <header className={`bar ${onAccent ? 'is-on-accent' : ''}`}>
      {/* Its data-state is set by Opening.tsx, as the name arrives. */}
      <a className="brand" id="brand" href="#about" aria-label="Andrei Luca, back to the top">
        <span className="brand__plate glass" ref={plate} />
        <span className="brand__word">Andrei</span>
        <span className="brand__word">Luca</span>
      </a>
      <nav className="bar__nav glass" aria-label="Main" ref={links}>
        {LINKS.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={current === id ? 'true' : undefined}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
