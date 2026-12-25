/**
 * How many pixels the 3D scene draws per CSS pixel. The browser stretches a canvas drawn at 1 over a phone that has
 * about 3, and every edge shows as steps: so the scene is drawn at the screen's own density.
 */
export const MAX_RATIO = 3;           // beyond it the eye sees no difference
export const PIXEL_BUDGET = 4.5e6;    // whole phones at full density; large dense monitors are drawn a little below theirs
export const SHARP_RATIO = 1.5;       // auto never goes below it on a dense screen: 1 is where the steps show

/** detail: 1 is full density; auto lowers it on a device that cannot keep up. */
export function pixelRatio({device = 1, width, height, quality = 'auto', detail = 1}){
  const dense = Math.max(device || 1, 1);
  if(quality === 'low') return Math.min(dense, 1);
  const room = Math.max(1, Math.sqrt(PIXEL_BUDGET/Math.max(1, width*height)));
  const full = Math.min(dense, MAX_RATIO, room);
  return quality === 'high' ? full : Math.max(Math.min(full, SHARP_RATIO), full*detail);
}
