import { useEffect, useState, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { giveUp } from '../store';
import { CAMERA, VIEW_HEIGHT } from './pose';

/* Position and size of a page element in world units. Figures are aligned to
   ordinary elements marked with data-anchor, so the layout stays in CSS. */
export function measureAnchor(name: string, canvas: HTMLCanvasElement, height: number) {
  const box = document.querySelector(`[data-anchor="${name}"]`)?.getBoundingClientRect();
  if (!box) return null;
  const view = canvas.getBoundingClientRect();
  const unit = VIEW_HEIGHT / height;
  return {
    x: (box.left + box.width / 2 - view.left - view.width / 2) * unit,
    y: -(box.top + box.height / 2 - view.top - view.height / 2) * unit,
    width: box.width * unit,
    height: box.height * unit,
  };
}

/* Draws only when the page scrolls or a figure asks for another frame. */
function DrawOnScroll() {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const draw = () => invalidate();
    addEventListener('scroll', draw, { passive: true });
    return () => removeEventListener('scroll', draw);
  }, [invalidate]);
  return null;
}

export function Stage({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  /* The ribbon draws text, so the font comes first. */
  useEffect(() => {
    let current = true;
    const done = () => current && setReady(true);
    document.fonts.load('700 40px "Mona Sans Variable"').then(done, done);
    return () => void (current = false);
  }, []);

  return (
    <div className="scene" aria-hidden="true">
      {ready && (
        <Canvas
          flat
          frameloop="demand"
          dpr={[1, 1.75]}
          camera={{ fov: CAMERA.fov, position: [0, 0, CAMERA.z], near: 1, far: 60 }}
          resize={{ scroll: false }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener('webglcontextlost', () => canvas.isConnected && giveUp());
          }}
        >
          <DrawOnScroll />
          {children}
        </Canvas>
      )}
    </div>
  );
}
