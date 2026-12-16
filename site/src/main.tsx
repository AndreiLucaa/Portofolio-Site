import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/mona-sans/wdth.css';
import './styles.css';
import './lib/palette';
import { App } from './App';
import { followPointer } from './lib/glass';
import { useStore } from './store';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

const hasWebGL = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();

/* The 3D scene needs WebGL, enough room, and a visitor who welcomes motion. */
function chooseMode() {
  const room = innerWidth >= 340 && innerHeight >= (innerWidth > 860 ? 560 : 640);
  const mode = hasWebGL && room && !reducedMotion.matches ? 'full' : 'static';
  document.documentElement.classList.toggle('full', mode === 'full');
  if (useStore.getState().mode !== mode) {
    useStore.setState({ mode, view: mode === 'full' ? 'ribbon' : 'list' });
  }
}

let lastWidth = innerWidth;
addEventListener('resize', () => {
  /* On phones a height-only change is the browser bar sliding away while
     scrolling. That must not switch the layout under the reader. */
  if (innerWidth === lastWidth && !finePointer.matches) return;
  lastWidth = innerWidth;
  chooseMode();
});
reducedMotion.addEventListener('change', chooseMode);
chooseMode();
followPointer();

/* Keeps the page class in step if the scene gives up on its own. */
useStore.subscribe(({ mode }) => document.documentElement.classList.toggle('full', mode === 'full'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
