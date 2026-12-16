/*
 * The three colours of the page, for everything drawn on a canvas. They are
 * set once, at the top of styles.css: ground and type are the harmonious pair,
 * pop is the accent.
 */
const style = getComputedStyle(document.documentElement);
const read = (name: string) => style.getPropertyValue(name).trim();

export const palette = {
  ground: read('--bg'),
  type: read('--text'),
  pop: read('--accent'),
};
