# Performance

## Targets

| Profile | Answers a touch | Longest pause while loading | 95% of frames under |
| --- | ---: | ---: | ---: |
| Computer, 1440×900, processor slowed 4 times | 2000 ms | 200 ms | 50 ms |
| Phone, 390×844, processor slowed 6 times | 3000 ms | 300 ms | 70 ms |

They are goals for real devices. Not every machine meets them: without a graphics card the game is much slower.

## How it is measured

`pnpm accept` opens the Open Galaxy and the fair on both profiles, without a cache. It fails if the game does not open, draw or
answer; a time over the target is reported and does not fail, because test machines draw without a graphics card and their times
vary. `pnpm accept:perf` runs only these measurements and does fail over the target. `pnpm perf:calibrate` recomputes the limits
for machines without a graphics card. Before a release that changes the drawing, measure on a real graphics card and play on a
real phone.

## What keeps it fast

- **Sharpness has a budget.** The scene is drawn at the density of the screen, up to 3, with smooth edges. Automatic quality starts
  within 4.5 million pixels and lowers a slow phone to a density of 2; no setting goes below 1.5 on a dense screen
  (`integration/pixel-ratio.js`).
- **Shaders compile in the background,** one variant for each kind of surface. Windows once took 13 seconds to compile a single
  shader with a loop over all kinds; `clay-shader.test.js` prevents its return.
- **The sky is six prepared images,** not computed when opening.
- **Opening does not replay history.** A saved state is shown at once and checked against the log in a worker.
- **Audio starts with the first touch.**
