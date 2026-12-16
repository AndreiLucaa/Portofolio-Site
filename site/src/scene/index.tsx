import { lazy, Suspense, type ComponentType } from 'react';
import { giveUp } from '../store';

/* Three.js is most of the download. The page is readable before it arrives,
   and stays complete if it never does. */
function scene(load: () => Promise<{ default: ComponentType }>) {
  const Scene = lazy(() =>
    load().catch(() => {
      giveUp();
      return { default: () => null };
    }),
  );
  return () => (
    <Suspense>
      <Scene />
    </Suspense>
  );
}

export const RibbonScene = scene(() => import('./RibbonScene'));
