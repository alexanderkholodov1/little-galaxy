/**
 * How many pixels the 3D scene draws per CSS pixel. The browser stretches a canvas drawn at 1 over a phone that has
 * about 3, and every edge shows as steps: so the scene is drawn at the screen's own density.
 */
export const MAX_RATIO = 3;           // beyond it the eye sees no difference
export const PIXEL_BUDGET = 4.5e6;    // auto draws whole phones at full density, and large dense monitors a little below theirs
export const SLOW_RATIO = 2;          // auto lowers a slow phone to this, never further
export const SHARP_RATIO = 1.5;       // nothing goes below it on a dense screen: 1 is where the steps show

/** detail: 1 is full density; auto lowers it on a device that cannot keep up. */
export function pixelRatio({device = 1, width, height, quality = 'auto', detail = 1}){
  const full = Math.min(Math.max(device || 1, 1), MAX_RATIO);
  if(quality === 'high') return full;
  const least = Math.min(full, SHARP_RATIO);
  if(quality === 'low') return least;
  const start = Math.min(full, Math.max(least, Math.sqrt(PIXEL_BUDGET/Math.max(1, width*height))));
  return Math.max(Math.min(start, SLOW_RATIO), start*detail);
}
