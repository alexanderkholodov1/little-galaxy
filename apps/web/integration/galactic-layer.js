/**
 * The galaxy as it is drawn. History stays the action log; this layer only decides where each body appears.
 *
 * Every stellar body (and the fire) anchors its own system. Anchors sit on two trailing logarithmic arms in
 * founding order (body id order), the fire innermost, and turn around the galactic core on a flat rotation curve,
 * ω(r) = V / r. Small bodies are drawn in the local frame of the system that holds them in the simulation (see
 * physicalHosts; their admission home only when the simulation names none): their simulated position relative to that
 * anchor, scaled so a system never exceeds a third of the radial spacing. Admission homes are capacity budgets: every
 * star launched inside the fire's home shares home 0, so membership by home alone draws every small body at the fire.
 * Nebulae are not members; they drift between the arms with the arm pattern. Every value is a pure function of
 * (record, time), except that a young launch keeps the system it was first drawn in (physicalHosts' `previous`).
 */
const TAU = Math.PI*2;
export const LAYER = Object.freeze({
  innerRadius: 36,        // the fire's galactic orbit
  step: 21,               // radial spacing between consecutive systems (2·systemRadius + 2·jitterRadius)
  jitterRadius: 1.5,      // per-body radial jitter (keeps the gap >= step - 2*jitter = 18 = 2*systemRadius)
  jitterAngle: 0.14,      // per-body angular jitter (radians)
  systemRadius: 9,        // half the smallest radial gap: systems never overlap
  liveRadius: 12,         // simulated distance drawn at systemRadius when a system is compact (light orbits reach 14, eased in)
  innerPeriod: 160,       // seconds per galactic turn of the innermost system (about 2.7 min; the outermost about 15)
  patternPeriod: 1200,    // seconds per turn of the dust arms (pattern speed, slower than every system)
  pitch: 0.3,             // arm pitch angle (radians, ~17°)
  mature: [60, 120],      // seconds of simulated age over which a member starts to size its system
  hold: 300,              // seconds of simulated time a recorded sky's body stays in a new system before it is drawn there
  founding: [30, 90],     // seconds of simulated age over which a new stellar body moves out to its own orbit
  laneFirst: 2.6,         // a recorded sky's first drawn orbit, outside the brightest star's glow
  laneGap: 1.5,           // between drawn orbits; a planet's moons fit inside it
  laneLast: 8.6,          // the outermost drawn orbit, inside systemRadius
  lanePeriod: 60,         // seconds per turn of the first drawn orbit; outer ones turn slower (Kepler, T ∝ r^1.5)
  moonOrbits: [0.45, 0.7],// a moon's drawn orbit around its planet
  moonPeriod: 6,          // seconds per turn of a drawn moon
});
export const SPEED = TAU*LAYER.innerRadius/LAYER.innerPeriod;   // V, units per second
export const PATTERN_SPEED = TAU/LAYER.patternPeriod;
const STELLAR = new Set(['fogon','star','binary','pulsar','blackhole']);
export const isStellar = kind => STELLAR.has(kind);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };

// A stable unit value per body id (and salt): deterministic jitter.
export function unit(id, salt = 0){
  let h = Math.imul((Number(id) | 0) ^ Math.imul(salt + 1, 0x27d4eb2f), 0x9e3779b1);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0)/4294967296;
}
// The trailing arm's angle at radius r (arm 0); the second arm is opposite.
export const armAngle = r => -Math.log(Math.max(r, 1e-6)/LAYER.innerRadius)/Math.tan(LAYER.pitch);
export const orbitRadius = index => LAYER.innerRadius + LAYER.step*index;
export const angularSpeed = r => SPEED/r;

/**
 * Systems and membership from one recorded state.
 * bodies: simulation bodies ({id, kind, p, v, m, bornStep}); entries: Map id → {home} (admission home, the launch
 * intent's system); homes: Map primary id (string) → home; hosts: Map body id → primary ids of the simulated system the
 * body orbits (see physicalHosts). Toys are not part of the record and are ignored.
 */
export function planGalaxy(bodies, entries = new Map(), homes = new Map(), hosts = new Map(), {lanes = false, slots = new Map()} = {}){
  const stellar = bodies.filter(b => !b.toy && isStellar(b.kind)).sort((a, b) => a.id - b.id);
  const fire = stellar.find(b => b.kind === 'fogon') ?? null;
  const ordered = fire ? [fire, ...stellar.filter(b => b !== fire)] : stellar;
  const anchors = ordered.map((b, index) => {
    const radius = orbitRadius(index) + (unit(b.id, 1) - .5)*2*LAYER.jitterRadius;
    const phase = (index % 2)*Math.PI + armAngle(radius) + (unit(b.id, 2) - .5)*2*LAYER.jitterAngle;
    return {id:b.id, index, radius, phase, kind:b.kind, mass:b.m ?? 1};
  });
  const byId = new Map(anchors.map(a => [a.id, a]));
  // The first stellar body admitted to each home anchors that home; home 0 (and anything unknown) is the fire's.
  const firstOfHome = new Map();
  for(const a of anchors){
    if(a.kind === 'fogon') continue;
    const home = homes.get(String(a.id));
    if(home !== undefined && home !== '0' && !firstOfHome.has(home)) firstOfHome.set(home, a.id);
  }
  const anchorOf = new Map(), nebulae = [];
  const fallback = fire ? fire.id : anchors[0]?.id ?? null;
  for(const b of bodies){
    if(b.toy) continue;
    if(byId.has(b.id)){ anchorOf.set(b.id, b.id); continue; }
    if(b.kind === 'nebula'){ nebulae.push(b.id); anchorOf.set(b.id, null); continue; }
    const host = hosts.get(b.id)?.find(id => byId.has(id));
    if(host !== undefined){ anchorOf.set(b.id, host); continue; }
    const home = entries.get(b.id)?.home;
    anchorOf.set(b.id, home !== undefined && home !== '0' && firstOfHome.has(String(home)) ? firstOfHome.get(String(home)) : fallback);
  }
  return {anchors, byId, anchorOf, nebulae, fireId:fire ? fire.id : null, lanes:lanes ? drawnLanes(bodies, anchorOf, slots) : null};
}
/**
 * A recorded sky (one replayed by a frozen kernel) keeps its true membership but not its orbits: its small bodies drift
 * in wide chaotic loops that read as a crowd. Each member is drawn instead on a circular orbit of its own in that system,
 * keeping its orbit while it stays in that system (slots: Map body id → {anchor, slot}, updated in place), so others
 * arriving or leaving never move it; a newcomer takes the innermost free orbit. Inner orbits turn faster. A moon turns
 * around the planet or giant of its system that arrived last before it (the first one, if it came earlier).
 * Returns Map body id → {anchor, radius, phase, rate, planet}.
 */
function drawnLanes(bodies, anchorOf, slots){
  const lanes = new Map(), members = new Map(), kind = new Map(bodies.map(b => [b.id, b.kind]));
  for(const b of [...bodies].sort((x, y) => x.id - y.id)){
    const anchor = anchorOf.get(b.id);
    if(anchor === undefined || anchor === null || anchor === b.id) continue;
    if(!members.has(anchor)) members.set(anchor, []);
    members.get(anchor).push(b.id);
  }
  const rate = r => TAU/LAYER.lanePeriod*Math.pow(LAYER.laneFirst/r, 1.5);
  for(const [anchor, ids] of members){
    const planets = ids.filter(id => kind.get(id) === 'planet' || kind.get(id) === 'giant');
    const moons = new Map(), ringed = [];
    for(const id of ids){
      const planet = kind.get(id) === 'moon' && planets.length ? [...planets].reverse().find(p => p < id) ?? planets[0] : undefined;
      if(planet === undefined){ ringed.push(id); continue; }
      const count = moons.get(planet) ?? 0; moons.set(planet, count + 1);
      const radius = LAYER.moonOrbits[count % LAYER.moonOrbits.length] + Math.floor(count/LAYER.moonOrbits.length)*0.25;
      lanes.set(id, {anchor, radius, phase:unit(id, 7)*TAU, rate:TAU/LAYER.moonPeriod, planet});
    }
    const used = new Set(), fresh = [];
    for(const id of ringed){ const kept = slots.get(id); if(kept && kept.anchor === anchor && !used.has(kept.slot)) used.add(kept.slot); else fresh.push(id); }
    for(const id of fresh){ let slot = 0; while(used.has(slot)) slot++; used.add(slot); slots.set(id, {anchor, slot}); }
    const full = Math.floor((LAYER.laneLast - LAYER.laneFirst)/LAYER.laneGap + 1e-9) + 1;
    for(const id of ringed){
      const {slot} = slots.get(id);
      // past the last orbit, more bodies share the gaps between orbits
      const radius = slot < full ? LAYER.laneFirst + LAYER.laneGap*slot : LAYER.laneFirst + LAYER.laneGap*((slot - full) % (full - 1) + 0.5);
      lanes.set(id, {anchor, radius, phase:unit(id, 7)*TAU, rate:rate(radius)});
    }
  }
  for(const id of [...slots.keys()]) if(!lanes.has(id) || lanes.get(id).planet !== undefined) slots.delete(id);
  return lanes;
}
/** A drawn orbit's offset from its system's anchor at T galactic seconds (a moon's includes its planet's). */
export function laneOffset(plan, id, T, out = [0, 0, 0]){
  const lane = plan.lanes?.get(id);
  if(!lane){ out[0] = out[1] = out[2] = 0; return out; }
  const a = lane.phase + lane.rate*T;
  let x = Math.cos(a)*lane.radius, z = Math.sin(a)*lane.radius;
  if(lane.planet !== undefined){ const p = laneOffset(plan, lane.planet, T, out); x += p[0]; z += p[2]; }
  out[0] = x; out[1] = 0; out[2] = z;
  return out;
}

/**
 * The simulated system each small body belongs to, from the simulation's own state, in this order: the system the
 * simulation is settling it into (calmHost, live kernel); the system that last captured it onto a rail (its recorded
 * host, kept while it drifts or flies again); while it is young (its first `young` seconds), the system it was launched
 * from: the one pulling it hardest (μ/r²) when first seen, kept in `previous` (Map body id → system id, updated in place)
 * so a launch falling between two systems is not drawn hopping between them. Membership therefore changes when the
 * simulation captures or settles a body somewhere else, never while an old body wanders. Any other body has no physical
 * system here and planGalaxy uses its admission home. A pure function of the simulated state and `previous`.
 * sim: {bodies, systems:[{id, prim, p, mu}], steps}. Returns Map body id → that system's primary ids.
 */
export function physicalHosts(sim, {young = LAYER.mature[1], dt = 1/120, previous = new Map(), sticky = null, hold = LAYER.hold} = {}){
  const hosts = new Map(), systems = sim.systems ?? [], byId = new Map(systems.map(s => [s.id, s]));
  const pull = (s, p) => s.mu/Math.max(1e-6, (p[0] - s.p[0])**2 + (p[1] - s.p[1])**2 + (p[2] - s.p[2])**2);
  const launched = new Set();
  for(const b of sim.bodies){
    if(b.toy || isStellar(b.kind) || b.kind === 'nebula') continue;
    let s = byId.get(b.calmHost) ?? byId.get(b.host);
    if(!s && ((sim.steps ?? 0) - (b.bornStep ?? 0))*dt < young){
      s = byId.get(previous.get(b.id));
      if(!s) for(const c of systems) if(!s || pull(c, b.p) > pull(s, b.p)) s = c;
      if(s){ previous.set(b.id, s.id); launched.add(b.id); }
    }
    // A recorded sky's body is drawn in a new system only once it has stayed there `hold` seconds (sticky: Map body id →
    // {id, cand, since}): its frozen kernel passes bodies between systems often, and each pass was a jump across the galaxy.
    if(s && sticky){
      const now = (sim.steps ?? 0)*dt, rec = sticky.get(b.id);
      if(!rec || !byId.has(rec.id)) sticky.set(b.id, {id:s.id, cand:null, since:now});
      else if(rec.id === s.id) rec.cand = null;
      else {
        if(rec.cand !== s.id){ rec.cand = s.id; rec.since = now; }
        if(now - rec.since >= hold){ rec.id = s.id; rec.cand = null; }
        else s = byId.get(rec.id);
      }
    }
    if(s) hosts.set(b.id, s.prim);
  }
  for(const id of [...previous.keys()]) if(!launched.has(id)) previous.delete(id);
  return hosts;
}

/** The anchor's place in the galaxy at T seconds after the galaxy's epoch. */
export function anchorAt(anchor, T, out = [0, 0, 0]){
  const a = anchor.phase + angularSpeed(anchor.radius)*T;
  out[0] = Math.cos(a)*anchor.radius; out[1] = 0; out[2] = Math.sin(a)*anchor.radius;
  return out;
}
export const patternAngle = T => PATTERN_SPEED*T;
/** A nebula's interarm place: between the arms, turning with the pattern. */
export function nebulaAt(id, plan, T, out = [0, 0, 0]){
  const n = Math.max(1, plan.anchors.length);
  const radius = LAYER.innerRadius + LAYER.step*(0.5 + unit(id, 3)*Math.max(1, n - 1));
  const a = armAngle(radius) + Math.PI/2 + (unit(id, 4) < .5 ? 0 : Math.PI) + (unit(id, 5) - .5)*0.4 + patternAngle(T);
  out[0] = Math.cos(a)*radius; out[1] = 0; out[2] = Math.sin(a)*radius;
  return out;
}
/** How far out the galaxy reaches (outermost orbit plus its system), for framing and the dust disc. */
export const galaxyRadius = plan => (plan.anchors.length ? Math.max(...plan.anchors.map(a => a.radius)) : LAYER.innerRadius) + LAYER.systemRadius*1.6;

/**
 * Per-system local scale. A member counts once it is mature (it has stopped flying from its launch), so a launch
 * never shrinks its own system while it flies; maturity is a smooth function of simulated age.
 */
export function systemScales(plan, bodies, simTime, dt = 1/120){
  const reach = new Map(plan.anchors.map(a => [a.id, LAYER.liveRadius]));
  const pos = new Map(bodies.map(b => [b.id, b]));
  for(const b of bodies){
    const anchorId = plan.anchorOf.get(b.id);
    if(anchorId === undefined || anchorId === null || anchorId === b.id) continue;
    const a = pos.get(anchorId); if(!a) continue;
    const age = simTime - (b.bornStep ?? 0)*dt;
    const r = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2])*smooth(LAYER.mature[0], LAYER.mature[1], age);
    if(Number.isFinite(r) && r > reach.get(anchorId)) reach.set(anchorId, r);
  }
  return new Map([...reach].map(([id, r]) => [id, LAYER.systemRadius/r]));
}
/** Simulated offset → drawn offset: linear inside the system; a body still flying beyond it is eased in (≤ 2 radii). */
export function mapLocal(rel, k, out = [0, 0, 0]){
  const R = LAYER.systemRadius, s = Math.hypot(rel[0], rel[2])*k;
  const shown = s <= R ? s : R + R*(1 - Math.exp(-(s - R)/R));
  const f = s > 1e-12 ? shown/s*k : k;
  out[0] = rel[0]*f; out[1] = Math.max(-R, Math.min(R, rel[1]*k)); out[2] = rel[2]*f;
  return out;
}
/** Drawn offset → simulated offset (inverse of mapLocal in the plane, inside the eased band). */
export function unmapLocal(shownRel, k, out = [0, 0, 0]){
  const R = LAYER.systemRadius, shown = Math.min(Math.hypot(shownRel[0], shownRel[2]), R*1.999);
  const s = shown <= R ? shown : R - R*Math.log(1 - (shown - R)/R);
  const f = shown > 1e-12 ? s/shown/k : 1/k;
  out[0] = shownRel[0]*f; out[1] = shownRel[1]/k; out[2] = shownRel[2]*f;
  return out;
}
/**
 * A frozen galaxy keeps turning. A member's local orbit continues from its frozen offset as a circular Kepler orbit
 * of the anchor's mass (the kernel's G), at the drawn radius expressed in live units, in its own sense of rotation.
 */
export function frozenOrbit(rel, relV, k, mu, elapsed, out = [0, 0, 0]){
  const shown = mapLocal(rel, k, out), s = Math.hypot(shown[0], shown[2]);
  if(!(s > 1e-9) || !(mu > 0)) return shown;
  const live = s/(LAYER.systemRadius/LAYER.liveRadius);
  const sense = rel[0]*relV[2] - rel[2]*relV[0] < 0 ? -1 : 1;
  const a = Math.atan2(shown[2], shown[0]) + sense*Math.sqrt(mu/(live*live*live))*elapsed;
  out[0] = Math.cos(a)*s; out[2] = Math.sin(a)*s;
  return out;
}

/**
 * Drawn positions for every body. positions: Map id → simulated [x,y,z] (already interpolated for this frame);
 * velocities: Map id → simulated velocity (frozen only); T: galactic seconds; simTime: simulated seconds of `positions`.
 * frozen: {elapsed, G} continues local orbits analytically past the frozen state.
 */
export function placeGalaxy(plan, bodies, positions, T, {scales, simTime = 0, frozen = null, velocities = null, dt = 1/120} = {}, out = new Map()){
  const at = new Map();
  for(const a of plan.anchors) at.set(a.id, anchorAt(a, T, out.get(a.id) ?? [0, 0, 0]));
  const tmp = [0, 0, 0], rel = [0, 0, 0], lane = [0, 0, 0];
  for(const b of bodies){
    if(b.toy) continue;
    const p = positions.get(b.id); if(!p) continue;
    const anchorId = plan.anchorOf.get(b.id);
    let o = out.get(b.id) ?? [0, 0, 0];
    if(anchorId === b.id){
      const own = at.get(b.id);
      o[0] = own[0]; o[1] = own[1]; o[2] = own[2];
      // A young stellar body is still in the system it was launched from; it then moves out to its own orbit.
      const age = simTime - (b.bornStep ?? 0)*dt, f = b.kind === 'fogon' ? 1 : smooth(LAYER.founding[0], LAYER.founding[1], age);
      if(f < 1){
        const host = nearestOlder(plan, b, positions);
        if(host){
          const hp = positions.get(host.id), hd = at.get(host.id);
          rel[0] = p[0] - hp[0]; rel[1] = p[1] - hp[1]; rel[2] = p[2] - hp[2];
          mapLocal(rel, scales?.get(host.id) ?? LAYER.systemRadius/LAYER.liveRadius, tmp);
          for(let i = 0; i < 3; i++) o[i] = (hd[i] + tmp[i])*(1 - f) + own[i]*f;
        }
      }
    } else if(anchorId === null){
      nebulaAt(b.id, plan, T, o);
    } else {
      const ap = positions.get(anchorId), ad = at.get(anchorId);
      if(!ap || !ad){ o[0] = o[1] = o[2] = 0; out.set(b.id, o); continue; }
      rel[0] = p[0] - ap[0]; rel[1] = p[1] - ap[1]; rel[2] = p[2] - ap[2];
      const k = scales?.get(anchorId) ?? LAYER.systemRadius/LAYER.liveRadius;
      if(plan.lanes?.has(b.id)){
        // A young launch flies from where it was thrown to its drawn orbit.
        laneOffset(plan, b.id, T, tmp);
        const f = smooth(LAYER.mature[0], LAYER.mature[1], simTime - (b.bornStep ?? 0)*dt);
        if(f < 1){ mapLocal(rel, k, lane); for(let i = 0; i < 3; i++) tmp[i] = lane[i]*(1 - f) + tmp[i]*f; }
      } else if(frozen){
        const v = velocities?.get(b.id), av = velocities?.get(anchorId);
        const rv = v && av ? [v[0] - av[0], v[1] - av[1], v[2] - av[2]] : [0, 0, 0];
        frozenOrbit(rel, rv, k, (frozen.G ?? 15)*(plan.byId.get(anchorId)?.mass ?? 1), frozen.elapsed, tmp);
      } else mapLocal(rel, k, tmp);
      o[0] = ad[0] + tmp[0]; o[1] = ad[1] + tmp[1]; o[2] = ad[2] + tmp[2];
    }
    out.set(b.id, o);
  }
  return out;
}
function nearestOlder(plan, b, positions){
  const p = positions.get(b.id); let best = null, d = Infinity;
  for(const a of plan.anchors){
    if(a.id >= b.id) continue;
    const q = positions.get(a.id); if(!q) continue;
    const dd = Math.hypot(p[0] - q[0], p[2] - q[2]);
    if(dd < d){ d = dd; best = a; }
  }
  return best;
}
