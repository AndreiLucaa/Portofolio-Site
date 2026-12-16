import { useEffect } from 'react';
import { syncProjects } from './data/github';
import { Career } from './sections/Career';
import { Contact } from './sections/Contact';
import { Nav } from './sections/Nav';
import { Opening } from './sections/Opening';
import { goToProject, Projects } from './sections/Projects';
import { Stack } from './sections/Stack';
import { useStore } from './store';

const projectIndex = (hash: string) =>
  useStore.getState().projects.findIndex((project) => `#project-${project.slug}` === hash);

export function App() {
  useEffect(() => {
    syncProjects().then(
      (projects) => useStore.setState({ projects, sync: 'synced' }),
      () => useStore.setState({ sync: 'saved' }),
    );
  }, []);

  /* Links to a single project work in both views. */
  useEffect(() => {
    const follow = () => {
      const index = projectIndex(location.hash);
      if (index !== -1) goToProject(index, 'instant');
    };
    const click = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#project-"]');
      const index = link ? projectIndex(link.hash) : -1;
      if (index === -1) return;
      event.preventDefault();
      history.pushState(null, '', link!.hash);
      goToProject(index);
    };
    const first = requestAnimationFrame(() => {
      const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: 'instant' });
      else follow();
    });
    document.addEventListener('click', click);
    addEventListener('popstate', follow);
    return () => {
      cancelAnimationFrame(first);
      document.removeEventListener('click', click);
      removeEventListener('popstate', follow);
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Opening />
        <Stack />
        <Projects />
        <Career />
        <Contact />
      </main>
    </>
  );
}
