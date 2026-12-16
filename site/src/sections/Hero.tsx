import type { RefObject } from 'react';
import { Marker } from './Marker';

const LAYERS = 3; // one for each colour of the page

/* The name is a pile of type layers. Opening.tsx moves it to the header. */
export function Hero({ name }: { name: RefObject<HTMLDivElement | null> }) {
  return (
    <section className="hero" aria-labelledby="name">
      <h1 className="sr-only" id="name">
        Andrei Luca
      </h1>
      <div className="hero__stage" aria-hidden="true">
        <div className="name">
          <div className="name__pile" ref={name}>
            {Array.from({ length: LAYERS }, (_, i) => (
              <div className="name__layer" key={i}>
                <span>Andrei</span>
                <span>Luca</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="hero__copy">
        <p>
          I study computer science at the University of Bucharest and build{' '}
          <Marker delay={1000}>where AI meets the web</Marker>, from Assembly up to React.
        </p>
        <div className="actions">
          <a className="button button--accent" href="#projects">
            See my projects
          </a>
          <a className="button" href="#contact">
            Get in touch
          </a>
        </div>
      </div>
    </section>
  );
}
