// Where a throw starts and how much room its star has. Read-only questions to the simulation, asked by the interface:
// nothing here changes how a galaxy evolves, so the live kernel stays the same.
import {TYPE_RULES} from '../js/sim/rules.js';

// The part of a star's orbit limit a throw starts within, so an oval orbit also fits.
const REACH = 0.7;
// Kept inside the edge of a star's pull: the galaxy turns while someone aims.
const MARGIN = 0.9;
const STEP = 0.25;

/** The distance from `host` to start a throw at, in the direction (x, z), at most `wanted` and at least `least`.
 *  Beyond some distance, on the side of a heavier neighbour, the simulation judges a throw against the neighbour and
 *  none can stay. Here a circular throw stays with its own star, whichever way it turns. */
export function launchRadius(sim, host, x, z, wanted, least){
  const d = Math.hypot(x, z) || 1, ux = x/d, uz = z/d;
  const far = Math.max(least, Math.min(wanted, (host.railLimit ?? Infinity)*REACH));
  const stays = r => {
    const v = Math.sqrt(host.mu/r), p = [host.p[0] + ux*r, host.p[1], host.p[2] + uz*r];
    return [1, -1].every(turn => {
      const c = sim.classify(p, [host.v[0] - turn*uz*v, host.v[1], host.v[2] + turn*ux*v]);
      return c.mode === 'rail' && c.s.id === host.id;
    });
  };
  let r = far;
  while(r > least && !stays(r/MARGIN)) r -= STEP;
  return Math.max(least, r);
}

/** How many more light bodies a star keeps. Past it, the simulation takes a body to another star after a minute, or
 *  lights a new one for it. Bodies that have just arrived count: they will take a place. */
export function roomAt(sim, host){
  // a recorded sky runs on the simulation of its day, which kept no places; nobody launches into it
  if(typeof sim.laneBounds !== 'function') return 0;
  const bounds = sim.laneBounds(host, host);
  if(!bounds) return 0;
  const open = sim.freeLanes(host, null, bounds, 0).free.length;
  const kept = sim.bodies.filter(b => b.calmHost === host.id && b.calmPlanet === undefined && (b.calmStart !== undefined || b.settled)).length;
  const arriving = sim.bodies.filter(b => b.calmHost === undefined && b.mode === 'rail' && b.host === host.id && !TYPE_RULES[b.kind]?.primary && b.parent === undefined).length;
  return Math.max(0, Math.min(sim.capacity(host) - kept, open) - arriving);
}
/** Bodies that take one of a star's places: not the ones that shine on their own, nor a moon, which joins a planet. */
export const takesRoom = type => type !== 'moon' && !TYPE_RULES[type]?.primary;
