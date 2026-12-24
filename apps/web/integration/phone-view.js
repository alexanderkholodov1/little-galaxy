/**
 * What a small screen shows at rest. The whole galaxy fitted into a phone draws a system about 35 pixels wide and its
 * planets one or two, so a phone opens on one system, close, and the whole galaxy is one tap away. The camera
 * comes closer, and all bodies grow by one same factor, so every proportion among them stays.
 */
export const SMALL_SCREEN = 600;          // CSS pixels on the shorter side: every phone, upright or on its side
export const isSmallScreen = (w, h) => Math.min(w, h) < SMALL_SCREEN;

/** Every body of a small screen, stars included, is drawn this much larger. */
export const SMALL_SCALE = 1.4;

const REACH_MIN = 3.6, REACH_MARGIN = 1.03;

/** The system to rest on: the one already chosen while it exists, else the one with most bodies (the first wins a tie). */
export function restingSystem(anchors, members, chosen = null){
  if(chosen !== null && anchors.some(a => a.id === chosen)) return chosen;
  let best = null, most = -1;
  for(const a of anchors){ const n = members.get(a.id) ?? 0; if(n > most){ most = n; best = a.id; } }
  return best;
}

/** How far a system's bodies are drawn from its star, for framing: never tighter than its first orbits. */
export function systemReach(distances, limit){
  const far = distances.reduce((m, d) => Number.isFinite(d) ? Math.max(m, d) : m, 0);
  return Math.min(limit, Math.max(REACH_MIN, far))*REACH_MARGIN;
}

/**
 * The closest distance at which a flat disc of radius R seen at elevation el stays inside the given share of the width
 * and height. tv: tangent of half the vertical field of view.
 */
export function fitSystem(R, el, tv, aspect, share){
  const near = R*Math.cos(el);
  return Math.max(Math.hypot(R/(tv*aspect*share.width), near), R*Math.sin(el)/(tv*share.height) + near);
}

/** How much farther the workshop's camera stands so the body fits the room its controls leave (1: the usual distance). */
export const benchRoom = (band, usual) => Math.min(2.2, Math.max(1, usual/Math.max(0.05, band)));
