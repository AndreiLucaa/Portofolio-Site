/* Type and plates tilted with CSS, and the ribbon drawn with WebGL, share this
   camera and this pose, so the page has one perspective. */
const FOV = 35;
export const VIEW_HEIGHT = 10; // world units visible from top to bottom at z = 0
export const CAMERA = {
  fov: FOV,
  z: VIEW_HEIGHT / 2 / Math.tan((FOV * Math.PI) / 360),
  /* The same distance for CSS, in stage heights. */
  perspective: 0.5 / Math.tan((FOV * Math.PI) / 360),
};

export const POSE = { x: 0.98, z: -0.7 }; // radians, as CSS turns
