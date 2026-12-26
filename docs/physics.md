# Physics

The simulation lives in `apps/web/js/sim`. It does not touch the page, so it runs the same in a browser, in a worker and in
Node. Every constant is in `rules.js`. (Comments in the code call an earlier version of this guide `SIM-DECISIONS.md`.)

## How bodies move

- **Stars, binaries, pulsars and black holes** attract everything. They are integrated with a leapfrog (kick, drift, kick) at a
  fixed step of 1/120 s, with a softening of 0.2 units.
- **Planets, moons, comets and the rest** feel gravity but do not cause it, so a quiet orbit is not disturbed by its neighbours.
  When they are bound to a star they travel on their exact Kepler orbit; near another star, or during an impact, they are
  integrated.
- **What escapes comes back.** Beyond 22 units from the centre a soft halo bends the path, and the body returns. A comet, an
  asteroid or a meteor may return as a comet; everything else returns as itself.
- **Impacts are gentle.** Bodies bounce and leave a visual effect. Nothing breaks, merges or disappears.

## How the galaxy settles

A launch keeps the orbit its throw created for its first minute. During the next five minutes it moves smoothly, without jumps in
position or speed, to a stable place: systems to sites 26 units apart that turn slowly around the centre, and small bodies to
their own circular orbit around a suitable star. When a neighbourhood is full, a new star lights up in the simulation. This is a
design decision, not a claim that a real galaxy behaves so: without it, constant launches ended in chaos and clusters.

## Why everyone sees the same sky

Each browser starts from the same log of launches ([launch log](launch-log.md)) and must reach the same result. So the simulation:

- advances in fixed steps, never with the time of a frame;
- visits bodies in the order of their identifiers;
- uses its own seeded random numbers;
- uses its own `sin`, `cos`, `exp`, `log` and similar functions (`math.js`), because browsers may round theirs differently;
- turns `-0` into `+0`, so a state saved and read again is identical.

## Changing the physics

The simulation has an identity: a hash of its files, comments included (`packages/shared/src/prototype-kernel.ts`, computed by
`scripts/kernel-identity.mjs`). A test fails if the files and the identity differ.

- **A recorded galaxy keeps the simulation it was made with.** The fair's is in
  `apps/web/integration/kernels/fair-alpha8`; do not edit it.
- **The Open Galaxy moves to the new one.** Its launches stay and are simulated again. The previous identity goes in
  `SUPERSEDED_KERNELS`, and the release does the migration.

`pnpm test:physics` checks the model.
