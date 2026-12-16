import { create } from 'zustand';
import { SAVED_PROJECTS, type Project } from './data/projects';
import { Spring } from './lib/math';

export type View = 'ribbon' | 'list';
export type SyncState = 'loading' | 'synced' | 'saved';

interface Store {
  /* 'full' moves in 3D. 'static' is the same page without it. */
  mode: 'full' | 'static';
  projects: Project[];
  sync: SyncState;
  view: View;
  activeProject: number;
}

export const useStore = create<Store>(() => ({
  mode: 'static',
  projects: SAVED_PROJECTS,
  sync: 'loading',
  view: 'list',
  activeProject: 0,
}));

/* Sets a value only when it changed, so the frame loop can call it freely. */
export function setIfChanged<K extends keyof Store>(key: K, value: Store[K]) {
  if (useStore.getState()[key] !== value) useStore.setState({ [key]: value } as Pick<Store, K>);
}

/* The page is complete without 3D, so any failure in it ends here. */
export const giveUp = () => useStore.setState({ mode: 'static', view: 'list' });

/* Values that change every frame. Kept out of React on purpose. */
export const motion = {
  turn: new Spring(0, 95, 18), // position on the project ribbon, in projects
  drag: null as null | { position: number },
  wakeRibbon: () => {},
  /* Set by the scene: which project is under this screen point? */
  pick: null as null | ((clientX: number, clientY: number) => number | null),
};
