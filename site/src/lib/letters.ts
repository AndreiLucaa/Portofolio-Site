import { clamp } from './math';

/*
 * A word large enough to fall into. The same place is used twice: the word is
 * drawn at any zoom, and a picture of it tells where its ink is.
 */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Word {
  text: string;
  font: string;
  stretch: CanvasFontStretch;
  spacing: string;
  x: number;
  y: number; // baseline
  /* Everything the word covers, tails included. */
  bounds: Box;
  /* The largest piece of ink with the shape of the screen. */
  window: Box;
  inkAt: (x: number, y: number) => boolean;
}

const SAMPLES = 1.4e6; // pixels in the picture of a word
const CAP = 0.73; // height of a capital, in font sizes
const TAIL = 0.2; // depth of a y or g

export const fontOf = (px: number) => `700 ${px}px "Mona Sans Variable", sans-serif`;

type Pen = Pick<Word, 'font' | 'stretch' | 'spacing'>;
function hold(ctx: CanvasRenderingContext2D, pen: Pen) {
  ctx.font = pen.font;
  ctx.fontStretch = pen.stretch;
  ctx.letterSpacing = pen.spacing;
}

/* `shown` below 1 draws the word part way up from behind a straight edge at
   its foot. At 0 nothing of it can be seen. */
export function drawWord(ctx: CanvasRenderingContext2D, word: Word, shown = 1) {
  if (shown <= 0) return;
  hold(ctx, word);
  if (shown >= 1) return ctx.fillText(word.text, word.x, word.y);
  const { x, y, width, height } = word.bounds;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.fillText(word.text, word.x, word.y + (1 - shown) * height);
  ctx.restore();
}

/* Fits a word in a box and finds the window in it. `aspect` is the screen's. */
export function setWord(text: string, box: Box, aspect: number): Word {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const stretch: CanvasFontStretch = aspect > 1 ? 'semi-expanded' : 'normal';
  const penAt = (px: number): Pen => ({ font: fontOf(px), stretch, spacing: `${-0.04 * px}px` });

  hold(ctx, penAt(100));
  const wide = (box.width / ctx.measureText(text).width) * 100;
  const size = Math.min(wide, box.height / (CAP + TAIL));
  const pen = penAt(size);
  hold(ctx, pen);
  const width = ctx.measureText(text).width;
  const height = size * (CAP + TAIL + 0.06);
  const x = box.x;
  const y = box.y + (box.height - size * (CAP + TAIL)) / 2 + size * CAP;
  const top = y - size * (CAP + 0.04);

  /* The picture is squeezed by the shape of the screen. The window we look
     for is then a plain square, and the largest one is found in one pass. */
  const scaleY = Math.sqrt((SAMPLES * aspect) / (width * height));
  const scaleX = scaleY / aspect;
  const columns = (canvas.width = Math.ceil(width * scaleX));
  const rows = (canvas.height = Math.ceil(height * scaleY));
  hold(ctx, pen);
  ctx.setTransform(scaleX, 0, 0, scaleY, -x * scaleX, -top * scaleY);
  ctx.fillText(text, x, y);
  const { data } = ctx.getImageData(0, 0, columns, rows);

  const ink = new Uint8Array(columns * rows);
  const square = new Uint16Array(columns * rows); // largest one ending at this pixel
  let best = { score: 0, side: 0, right: 0, bottom: 0 };
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < columns; c++) {
      const i = r * columns + c;
      if (data[i * 4 + 3] < 250) continue;
      ink[i] = 1;
      const side = 1 + Math.min(square[i - 1], square[i - columns], square[i - columns - 1]);
      square[i] = side;
      /* Between near equals, the one nearest to the middle of the word. */
      const off = Math.abs((c - side / 2) / columns - 0.5) + Math.abs((r - side / 2) / rows - 0.5);
      const score = side * (1 - 0.08 * off);
      if (score > best.score) best = { score, side, right: c, bottom: r };
    }
  }

  const side = best.side * 0.95; // clear of the edge
  const inset = (best.side - side) / 2;
  return {
    text,
    ...pen,
    x,
    y,
    bounds: { x: x - size * 0.1, y: top, width: width + size * 0.2, height },
    window: {
      x: x + (best.right - best.side + 1 + inset) / scaleX,
      y: top + (best.bottom - best.side + 1 + inset) / scaleY,
      width: side / scaleX,
      height: side / scaleY,
    },
    inkAt: (px, py) => {
      const c = Math.round((px - x) * scaleX);
      const r = Math.round((py - top) * scaleY);
      return c >= 0 && r >= 0 && c < columns && r < rows && ink[r * columns + c] === 1;
    },
  };
}

/* ------------------------------------------------------------------ camera */

export interface View {
  x: number;
  y: number;
  scale: number;
}

/*
 * Where a level and the ones inside it are on the screen, `t` of the way into
 * its window. The zoom is even to the eye, because each step multiplies, and
 * it turns around the one point that both ends of the fall have in common.
 */
export function viewsFrom(words: Word[], level: number, t: number, screenWidth: number): View[] {
  const { window } = words[level];
  const ratio = window.width / screenWidth;
  const scale = (1 / ratio) ** clamp(t);
  const stillX = window.x / (1 - ratio);
  const stillY = window.y / (1 - ratio);
  const views: View[] = [{ x: stillX * (1 - scale), y: stillY * (1 - scale), scale }];
  for (let next = level; next < words.length - 1; next++) {
    const outer = views.at(-1)!;
    const hole = words[next].window;
    views.push({
      x: outer.x + hole.x * outer.scale,
      y: outer.y + hole.y * outer.scale,
      scale: (outer.scale * hole.width) / screenWidth,
    });
  }
  return views;
}
