import { useEffect, useRef, useState } from 'react';
import { external } from '../lib/external';
import { clamp, easeInOut, mix, Spring } from '../lib/math';
import { frameLoop } from '../lib/scroll';
import { CAMERA, POSE } from '../scene/pose';
import { useStore } from '../store';

const EMAIL = 'mihaiandreiluca16@yahoo.com';
const [NAME, HOST] = EMAIL.split('@');

const LINKS = [
  ['GitHub', 'https://github.com/AndreiLucaa'],
  ['LinkedIn', 'https://www.linkedin.com/in/andrei-luca-48a17a331/'],
  ['Instagram', 'https://www.instagram.com/andreii.luca_/'],
  ['Facebook', 'https://www.facebook.com/profile.php?id=100007215496953'],
];

const PLATES = 3;

/* The way back from the opening: a pile of tilted plates closes up, turns to
   face you, and the top one becomes the last screen of the page. */
function useLanding() {
  const full = useStore((state) => state.mode === 'full');
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!full) return;
    const track = section.current!;
    const stage = track.firstElementChild as HTMLElement;
    const pile = stage.firstElementChild as HTMLElement;
    const plates = [...pile.children] as HTMLElement[];
    const progress = () => {
      const { top, height } = track.getBoundingClientRect();
      /* Starts while the stage is still rising into view. */
      const lead = innerHeight * 0.55;
      return clamp((lead - top) / (height - stage.offsetHeight + lead));
    };
    const landing = new Spring(progress(), 130, 23);

    const { stop } = frameLoop((dt) => {
      landing.target = progress();
      landing.step(dt);
      const flat = easeInOut(clamp(landing.value * 1.04));
      const tilt = 1 - flat;
      const height = stage.offsetHeight;
      const size = mix(innerWidth > 860 ? 0.4 : 0.5, 1, flat);
      stage.style.perspective = `${height * CAMERA.perspective}px`;
      pile.style.transform =
        flat === 1
          ? 'none'
          : `scale3d(${size}, ${size}, ${size}) rotateX(${POSE.x * tilt}rad) rotateZ(${POSE.z * tilt}rad)`;
      plates.forEach((plate, i) => {
        plate.style.transform = `translateZ(${(1 - i) * height * 0.3 * tilt}px)`;
        plate.style.visibility = i > 0 && flat > 0.999 ? 'hidden' : 'visible';
      });
      return !landing.settled;
    });

    return () => {
      stop();
      for (const node of [stage, pile, ...plates]) node.removeAttribute('style');
    };
  }, [full]);

  return section;
}

export function Contact() {
  const section = useLanding();
  const address = useRef<HTMLAnchorElement>(null);
  const [label, setLabel] = useState('Copy email address');

  useEffect(() => {
    if (label === 'Copy email address') return;
    const timer = setTimeout(() => setLabel('Copy email address'), 2000);
    return () => clearTimeout(timer);
  }, [label]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setLabel('Copied');
    } catch {
      /* Clipboard blocked: select the address so it can be copied by hand. */
      getSelection()?.selectAllChildren(address.current!);
      setLabel('Press copy now');
    }
  };

  return (
    <section className="landing" id="landing" aria-labelledby="contact-title" ref={section}>
      <div className="landing__stage">
        <div className="landing__pile">
          <div className="contact">
            <div>
              <h2 id="contact-title">Get in touch</h2>
              <p className="contact__lead">
                Write to me about a collaboration, or just to say hello. I'm in Bucharest, Romania.
              </p>
            </div>
            <div>
              <a className="contact__email" href={`mailto:${EMAIL}`} ref={address}>
                {NAME}
                <wbr />@{HOST}
              </a>
              <div className="contact__row">
                <button type="button" className="button button--dark" onClick={copy}>
                  <span aria-live="polite">{label}</span>
                </button>
                <ul className="contact__links">
                  {LINKS.map(([name, href]) => (
                    <li key={name}>
                      <a href={href} {...external}>
                        {name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <footer className="foot">
              <p>© {new Date().getFullYear()} Andrei Luca</p>
            </footer>
          </div>
          {Array.from({ length: PLATES - 1 }, (_, i) => (
            <div className="landing__plate" key={i} aria-hidden="true" />
          ))}
        </div>
      </div>
      <span className="mark mark--contact" id="contact" />
    </section>
  );
}
