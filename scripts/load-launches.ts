// How many people can launch at the same moment? Simulated visitors use the game's own store and the real rules against
// the local emulators. Never against a real project: a run writes to the galaxy.
// usage: node scripts/load-launches.mjs [visitors=5,10,25,50] [once]     ("once" launches without waiting turns, to compare)
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, terminate, setLogLevel } from 'firebase/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import { createGalaxyStore } from '../packages/shared/src/index.ts';
import { firestoreGalaxyDriver, ServerClock } from '../packages/shared/src/firestore-galaxy-driver.ts';
import { takeTurns } from '../apps/web/integration/contention.js';
import { launchIntent } from '../apps/web/integration/replay.js';
import { seedGalaxy, withDatabase } from '../tests/ui/galaxy-fixture.js';

const sizes = (process.argv[2] ?? '5,10,25,50').split(',').map(Number), once = process.argv[3] === 'once';
setLogLevel('silent');
const projectId = 'demo-little-galaxy', origin = 'http://127.0.0.1:8080';
async function visitor(n: number) {
  const app = initializeApp({ projectId, apiKey: 'demo', appId: 'demo' }, `visitor-${n}-${Math.random()}`);
  const auth = getAuth(app), db = getFirestore(app), clock = new ServerClock();
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  await signInAnonymously(auth);
  const driver = firestoreGalaxyDriver(db, { clock, getToken: () => auth.currentUser!.getIdToken(), emulatorOrigin: origin });
  const uid = auth.currentUser!.uid;
  const store = createGalaxyStore(driver, { uid, memberId: crypto.randomUUID(), now: clock.now });
  return { driver, store, clock, close: async () => { await terminate(db); await deleteApp(app); } };
}
for (const size of sizes) {
  const id = await seedGalaxy(`load-${size}-${Date.now()}`);
  const people = await Promise.all(Array.from({ length: size }, (_, n) => visitor(n)));
  const galaxy = await withDatabase(async (db: Firestore) => (await db.doc(`galaxies/${id}`).get()).data());
  const took: number[] = [], failed: Record<string, number> = {}; let tries = 0;
  const start = performance.now();
  await Promise.all(people.map(async (p, n) => {
    const a = n * 2.4, from = performance.now();
    const intent = { ...launchIntent({ id: crypto.randomUUID(), system: '0', name: '', design: { type: 'planet', seed: n + 1, size: .5, pal: 1 },
      origin: [6 * Math.cos(a), 6 * Math.sin(a)], velocity: [-1.5 * Math.sin(a), 1.5 * Math.cos(a)] }, galaxy, galaxy.epoch, -1), effectiveTick: 0 };
    for (const part of ['origin', 'velocity'] as const) intent[part] = intent[part].map((x: number) => x + 0);
    let sequence = 0;
    const moved = async () => { const head = await p.driver.get<{ sequence: number }>(`galaxies/${id}/control/head`), before = sequence; sequence = head?.sequence ?? 0; return sequence > before; };
    const attempt = async () => { tries++; return p.store.launch(id, intent); };
    try {
      await p.driver.get('config/live');
      await (once ? attempt() : takeTurns(attempt, { moved }));
      took.push(performance.now() - from);
    } catch (cause) { const error = cause as { code?: string; message: string }, key = `${error.code ?? ''} ${String(error.message).slice(0, 90)}`; failed[key] = (failed[key] ?? 0) + 1; }
  }));
  const total = performance.now() - start, sorted = took.sort((a, b) => a - b), at = (q: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0);
  const saved = await withDatabase(async (db: Firestore) => ({ head: (await db.doc(`galaxies/${id}/control/head`).get()).data(), actions: (await db.collection(`galaxies/${id}/actions`).get()).size }));
  console.log(JSON.stringify({ visitors: size, accepted: took.length, failed, runs: tries, medianMs: at(.5), p95Ms: at(.95), slowestMs: at(1), totalMs: Math.round(total), sequence: saved.head.sequence, recorded: saved.actions }));
  await Promise.all(people.map(p => p.close()));
}
process.exit(0);
