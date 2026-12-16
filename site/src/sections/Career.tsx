import type { ReactNode } from 'react';
import { external } from '../lib/external';
import { Heading } from './Heading';
import { Marker } from './Marker';

const ENTRIES: { when: string; title: string; text: ReactNode }[] = [
  {
    when: '2024 to 2027',
    title: 'University of Bucharest',
    text: 'Bachelor in Computer Science, graduating in July 2027. Data structures and algorithms, object-oriented programming, web development.',
  },
  {
    when: 'Since November 2024',
    title: 'Association of Students in Mathematics and Computer Science',
    text: (
      <>
        Helped the faculty job fair reach <Marker>1,000 students in person and 32,500 online</Marker>{' '}
        by managing partnerships with IT companies. Found sponsors for ASMI Days, an event for{' '}
        <Marker>500 students</Marker>.
      </>
    ),
  },
  {
    when: 'April 2025',
    title: 'JetBrains Hackathon',
    text: (
      <>
        Finished <Marker>2nd of 20 teams</Marker> with{' '}
        <a className="link" href="#project-logicflow">
          LogicFlow
        </a>
        , a pseudocode interpreter that helps students move from exam exercises to real code.
      </>
    ),
  },
  {
    when: 'April 2025',
    title: 'Google Hackathon',
    text: (
      <>
        Built{' '}
        <a className="link" href="#project-agritech">
          AgriTech
        </a>
        , a garden monitor for Android and WearOS, in <Marker>24 hours</Marker>.
      </>
    ),
  },
];

const CV = 'imagini/CV_AndreiLuca.pdf';

export function Career() {
  return (
    <section className="career" id="career" aria-labelledby="career-title">
      <div className="career__head">
        <Heading id="career-title">Experience</Heading>
        <div className="actions">
          <a className="button button--accent" href={CV} {...external}>
            Open my CV
          </a>
          <a className="button" href={CV} download>
            Download it
          </a>
        </div>
      </div>
      <ol className="timeline">
        {ENTRIES.map((entry) => (
          <li key={entry.title}>
            <p className="timeline__when">{entry.when}</p>
            <h3>{entry.title}</h3>
            <p className="timeline__text">{entry.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
