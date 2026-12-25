# Changelog

## 1.1.2 — a sharp 3D scene on every screen, 2026-12-25

- Fixed a problem where the 3D scene looked pixelated, above all on phones: it is now drawn for the density of each screen,
  with smooth edges, on phones, tablets and computers.
- Orbits and the slingshot are smooth lines, as thick on a phone as on a computer.
- The automatic quality lowers the detail on a slow device without going back to visible pixels. High always draws at the
  density of the screen, up to 3, and Light draws the fewest pixels that still look smooth.

## 1.1.1 — the galaxy up close on phones, and launches that find their orbit, 2026-12-24

- Fixed a problem where no throw could stay in orbit on the side of a star that faces a heavier neighbour; from the
  Campfire this could be every throw. A launch now starts where its own star keeps it (`integration/launch-point.js`).
- Fixed a problem where launches were refused when several people launched at the same moment. They now wait their turn: 50
  simultaneous launches, all accepted on the local emulators (`scripts/load-launches.mjs`), where 22 of 25 were refused before.
- Fixed a problem where a throw exactly along an axis was refused.
- A star keeps a limited number of bodies. The launch and its result now say when a star has them all and that the body
  will move to another, the list of systems shows which have room, and a visitor who chose no star starts at one with room.
- The button that takes a body to the launch pad stays in sight in short windows.
- Public nicknames refuse a wider vocabulary in Spanish and English, also when it is disguised. A name already saved that
  uses it is shown as anonymous (`packages/shared/src/rude.ts`).
- Stars that lit on their own are numbered, so they can be told apart.
- The link to the fair no longer reads as an event still to come.
- Fixed a problem where a body stretched too much while its size changed.
- Fixed a problem where the title screen's button opened with a focus ring.
- Fixed a problem where the result of an earlier launch could appear over a new one.
- The sound is louder at every volume, with a limiter that keeps it from distorting.
- On a phone the galaxy opens on one system seen up close: its planets measure from 8 to 16 pixels across, where 1.1.0 drew them
  at about 2. A button and a pinch show the whole galaxy and come back. The timelapse and the booth still show all of it.
- Phones, upright and on their side, down to 320 pixels wide: no control or panel covers another, no text is under 13 pixels,
  names keep clear of the controls, and the workshop's body stands in the room its controls leave.
- A body whose card is open stands beside the card instead of behind it, and the camera moves with it.
- Fixed a problem where the sky could stay empty when a body arrived just as the galaxy was about to be drawn.
- Fixed a problem where the trails behind the bodies shook, and drew spikes on slow devices.
- Fixed a problem where a body saved without a name showed an internal identifier.
- Development: the device tests measure the size of the bodies on phones and the contrast of the panels.
- On a phone on its side, the workshop's controls sit beside the body instead of over it.
- Development: the local emulators open no window on Windows (`scripts/quiet-java.mjs`).
- The simulation and the live kernel are the same as in 1.1.0: no body moves with this version.

## 1.1.0 — the public release: a galaxy of many solar systems, a readable fair and its timelapse, 2026-12-21

- The shared galaxy's simulation (a new live kernel, `proto4`). Each star keeps a family
  of light bodies (four for the fire, two to four for other stars) on orbits 1.5 units
  apart; a moon launched at a planet orbits that planet. When no nearby system has a free
  orbit, the simulation ignites a nursery star beside the body, on the next place of the
  galaxy, and a new solar system begins there. Bodies and homes are recorded in id order,
  so every replay of a log gives the same state.
- The Open Galaxy keeps its id, its accepted launches and its bodies. The release
  migrates it in place to the new kernel (`ensureOpenSandbox`): it sets the kernel and
  removes the states stored under the old one (live snapshot, checkpoint, certification),
  which the new kernel re-derives from the log. The fair is untouched: its record,
  kernel and nicknames stay as they were.
- The sky says when a day's visits are spent and offers to try again; the narrowest phones keep
  the way back clear of the other controls; the keeper's panel never shows a list from before
  a change. Creating a galaxy is no longer refused
  when the browser's clock runs slightly ahead of the server's.
- The game's heavy files (scripts, sky, fonts) come from Cloudflare, whose static files have no
  quota (`scripts/files-host.mjs`). The page, its styles, its worker and its data stay on its own
  address, which also keeps a copy of everything for a visitor who cannot reach Cloudflare.
- The Open Galaxy opens at once: the build ships its state computed by the current kernel
  from the public log, which the client shows while the worker verifies it by a full
  replay.
- The fair is drawn readable. Bodies keep their true size at every zoom instead of
  growing until they seemed inside their stars; each system's members are drawn on their
  own circular orbits, turning at the rate the timelapse plays; a body is drawn in a new
  system only after it has stayed there five simulated minutes, and travels there along a
  smooth arc.
- The timelapse plays at up to 240x. Each new body is announced with a ring, sparks and a
  caption. At high speed, when the replay falls behind, it steps through the fair's
  recorded moments (one each simulated minute) instead of re-simulating, so it keeps its
  speed late in the fair; if a moment cannot be fetched it goes on simulating from the
  nearest moment it holds.
- Zoomed onto a body or a system of a recorded sky, a round arrow button returns to the
  whole galaxy instead of the exit. Seeing the whole galaxy frames it closer and ignores
  open cards. The galaxy dust no longer jumps up close (its angle is wrapped to one turn
  before it reaches the GPU).
- An About panel in Spanish and English: the game, the fair it was born for, its author
  and links to his portfolio, LinkedIn, Instagram and GitHub. Page description and link
  previews (Open Graph and Twitter cards with an image). The counter reads "bodies in this
  galaxy".
- Small phones: the timelapse controls take less of the screen and the six speeds share
  one row. The About panel has a near-solid ground, legible where the browser draws no
  blur.
- Releases follow CASPIAN's versioning: a merge releases the number its pull request names
  (its title, else its milestone branch's target), and nothing invents one; any other build is
  named by `git describe` from the last release.
- The title screen shows the galaxy centred behind the title, at a natural perspective; the
  resting view frames the bodies, closer, with the arms reaching past the screen's edges.
- One design for the controls: the switches in Settings have no circle around them, every back arrow is
  centred and without a dot, About looks like the buttons beside it, scroll bars follow the theme, and the
  timelapse speeds are at least 44px wide on phones. Settings shows the version that is running.
- A link to a galaxy that does not exist offers the way to the Open Galaxy. A timelapse taken back to before
  the system on screen existed shows the whole galaxy instead of empty space.
- Names can be read from afar. A visit downloads a third less: the painted sky is stored in lossless WebP.
- When the free database's daily allowance is spent, the game says that many people are visiting; when Google refuses
  another anonymous account from a crowded network, the sky still opens and the first launch signs in. Notices never
  show a raw error. With a mouse, the hint speaks of the wheel and clicks.
- `rehearsal/**` branches and pull requests to `main` also run the rules, interface, live-deploy, acceptance and device suites (ten screens on three engines) on GitHub.
- CI and the release run on Ubuntu 24.04 (Playwright's Chromium does not support the
  newer `ubuntu-latest` image).

## 1.0.0-alpha.10.0-rc3 — every body inside the free band, a release that cannot check out a branch, 2026-10-30

- The galaxy is centred by its drawn rims. Seen from above, the disc's near rim is
  closer to the camera and drawn larger than its far rim; centring the core left all
  the spare room above the galaxy and none below it, so on a laptop the timelapse
  panel covered a fair body. The fitting distance is unchanged; the picture is lifted
  by the difference of the two rims.
- The band counts every main button and the bottom sheet: the fair's "Watch the
  timelapse" is a link styled as the main button and was not counted (the band ran to
  the screen's edge, 86 px below it), and the phone timelapse panel (272 px, taller than
  the card limit) was skipped.
- Acceptance requires every fair and timelapse body inside the free band at rest, and
  the band to end above the main control. It fails on rc2 (a body at 709 px under a
  708 px panel; a fair band ending 86 px below the button) and passes now.
- The release checks out its tag by full ref. The rc2 release stopped at its guard:
  the merged PR branch had the tag's name, and a bare name checks out the branch.
- Local checks read the deployed web configuration from lazily imported chunks
  (a template-literal `import()`; the old pattern also skipped chunk names with
  `x`, `6` or `0`).

## 1.0.0-alpha.10.0-rc2 — the galaxy turns, opens fast, launches work, the admin on the game’s address, 2026-10-29

- A real galaxy that turns. Every stellar body and the fire anchor their own system on
  two logarithmic spiral arms around a galactic core, on a flat rotation curve (inner
  system ~3.5 min per turn, outermost ~15), as a pure function of the synchronized
  clock: every screen shows the same sky and the frozen fair keeps turning. Small
  bodies stay in the system they were launched into; systems never overlap. Sizes read
  by type (black hole > star > giant > planet > moon > asteroid; nebula widest). The
  timelapse uses the same layer and draws the playback moment at display rate,
  interpolated between published frames. Frozen kernels, records and replay proofs are
  unchanged.
- The galaxy is framed in the band the page's chrome leaves free (on a phone it no
  longer leaves the bottom half empty). The Author control sits in the same top-left
  row on the Open Galaxy, the fair and the timelapse. The launch pad ring shows only
  while a body is on it or being placed (the floating “halo”). Author, language and
  fair-visit controls share the press animation (reduced motion unchanged).
- The disc-measuring hook exists from the first drawn sky, so the fair and timelapse
  acceptance no longer measure before deferred shader work ends.

- Reduce opening and interaction work: batch public reads, defer private membership
  and initial trails, share geometry and trail buffers, cache glass bounds, start
  audio on demand, cap pixel ratio and skip unchanged drawing-buffer resets.
  Bake the identical procedural sky (six-direction comparison: 0/255 difference)
  and disable production shader diagnostics while warming programs asynchronously.
- Calibrate the SwiftShader regression gate from three cold rounds of `790d952`:
  longest task ≤700 ms laptop (worst 492 ms), ≤400 ms phone (worst 293 ms).
  All four `eeee1d1` cases fail: 1504/834 ms laptop and 837/1065 ms phone.
  Keep measuring startup/frame p95 but remove their overlapping software limits;
  hardware targets remain 2000/200/50 ms laptop and 3000/300/70 ms phone.
  Add repeatable `pnpm perf:calibrate` proposals and guard per-kind clay defines
  and uniform shader loop bounds against the Windows compiler freeze.
  See `docs/plan/performance.md` for all rounds and the separate hardware rehearsal.

- Avoid a duplicate frozen-endpoint restoration and scrubbing-index read on ordinary
  visits; parallelize direct-galaxy public reads with selection and remove repeated
  frame-helper array allocations with exactly equal output. Phone SwiftShader
  before→after: BAD 6555/277/217→5623/309/283 ms, Open
  4495/240/150→4610/245/133 ms (interactive/task/frame p95). Hardware phone targets
  remain unproven; renderer findings are recorded for the lead without visual changes.

- Fix the empty admin and first-paint flash caused by EasyList hiding the old `ad-`
  namespace. Rename every admin class and ID to `keeper-`; vendor EasyList’s generic
  selectors and gate all shipped markup plus rendered admin states in `pnpm check`.
- Revert the rc1 domain move. Keep the admin at
  `https://alexanderkholodov.web.app/little-galaxy/admin` in the game’s account system.
  Open Firebase Google sign-in synchronously in a popup; show session progress and
  actionable errors. Preserve the server-side verified-Google allowlist unchanged.
- Disable data-project Hosting content at release and require Firebase’s reserved
  auth helper to remain available. Probe the admin after the portfolio release is live.
- Exercise real Auth emulator popups and keeper/outsider journeys under EasyList styles.
  Replace redirect and Hosting-deploy assertions with popup and content-retirement checks.

- Provision the acceptance sandbox 36 hours before its first real-client launch, across
  a quota-window boundary. Verify second-browser visibility and ownership-checked,
  history-preserving administrative removal of the test body.
- Add `pnpm accept:live <url>` and a candidate-channel release launch proof with cleanup
  and a receipt. The visitor remains anonymous; the admin credential stays server-side.
- Fix a reproduced returning-session denial caused by a stale server-time anchor:
  refresh server time before profile and launch writes. Add a fifth long-gap regression
  that fails with the stale anchor and requires real admission-time synchronization.
  Original-age, saved/legacy-name, older-membership and persisted-Google cases pass.
  Retain all rules; the original historical request still lacks a browser receipt.

- Cover four returning-visitor storage/Auth states in the aged first-launch journey.
  Wait on the first playback event before requiring its sequence at every speed.
- Restore seven-day PR previews from the checked artifact with one updated PR comment.
  Require the exact release candidate to pass the real launch and cleanup proof before
  rules deployment or live portfolio dispatch; use existing credentials only.

- Count visitor bodies in admin cards, metrics and backup summaries, excluding generated
  hosts (BAD: 21). Remove fair-display selection; the screen follows the active galaxy.
  Use the approved Open Galaxy / Galaxia abierta name without changing layout or styles.

- Fix production launch refusals caused by a stale effective tick. The client stamped a
  launch and, on a busy phone or behind the page's own live-snapshot upload, sent the
  commit seconds later; the action rule allowed only 1.5 s and Firestore reported a
  permissions error. By the owner's decision (few limits, launches that always work), the
  rules no longer compare any client-stamped time with the server clock on the launch path:
  removed are the action's acceptedAt within 30 s, the launch tick within -1.5 s/+15 s and
  the member's lastSeen within 30 s. Shape, ownership, sequence, hash and frozen-galaxy
  checks stay. A 6x-throttled phone journey proves a commit six seconds late is accepted.
- Explain every non-connection refusal plainly ("The sky could not take this launch…")
  for nine seconds below the aim reading on phones; the body stays in hand to throw again.

## 1.0.0-alpha.10.0-rc1 — an open shared sandbox and the original fair, ready to visit, 2026-10-27

- Open active galaxies from canonical leased snapshots, verify history in the background and fall
  back on mismatch; evaluate mature orbits directly and share deterministic contact grids.
- Keep the original fair kernel and history intact. Build verified endpoint and indexed timeline
  assets into every release; frozen visits and seeks avoid replaying hours without an admin step.
- Open timelapse at the recorded endpoint, play from its first launch, support pointer and
  Home/End/arrow seeking, and display completed frames and each launch at every playback speed.
- Preserve checkpoint coordinates at compact-launch frame changes and frame every body with the
  camera, including distant travellers; remove the old home-view crop.
- Anchor the current kernel's mature galaxy on the fire and guide light bodies into its system;
  preserve genuine satellite captures. Black holes retain their bodies and orbits without shifting
  the settled galactic anchor.
- Preserve the physical launch minute, deterministic snapshots/replay and finite settling bridges.
  Add no player cooldown, cap or budget. Record before/after timings and fair-intent end states.
- Keep each welcome-title word on one line, and draw the timelapse arrow as an icon so a missing font glyph never shows as a box.
- Create and activate an open sandbox idempotently during release; preserve all frozen generations.
- Explain Be A Dragon 2026, visitor nicknames and timelapse in English and Spanish; add clear
  navigation between the shared sandbox, fair and timelapse, with a phone-sized information panel.
- Replace blocked cross-site Google popups with Firebase's standard same-tab redirect on the data
  project's own Hosting address, keeping the server-side verified-Google keeper allowlist.
- Honour exact release-candidate requests. Run the same local `pnpm check` in one CI job;
  remove preview, rules and browser jobs from GitHub. Prove built-client journeys with local
  `pnpm accept`, production public reads and an isolated emulator seeded from an ignored export.
- A merge to main publishes the keeper admin to the data project Hosting, then deploys rules,
  indexes and the client directly. The rules environment only allows `main` and `v*` tags and has no manual reviewer.
- Publish replay moments without visitor nicknames; restore those labels in memory from hash-pinned history.
- Draw wide recorded orbits inside the painted spiral so the opening shows readable bodies and the
  fire without changing the stored history. Use the same Unbounded/Figtree typography, glass,
  pill navigation and speed chips across the fair, timelapse and workshop in both themes.
- Centralize recorded explanations, navigation and playback copy; correct the Spanish orbit count
  and give the workshop dice readable contrast. Consolidate component styles at their source.
- Keep failed acceptance assertions in its JSON report. Check actual timelapse return navigation,
  visible product typefaces and projected body sizes, with EN/ES phone/laptop screenshots in both themes.
- Keep the timelapse's running clock and replay requests together, so suspending live-world
  visibility updates cannot leave Play running without frames. Retain per-speed failure state.

## A-show presentation — 2026-10-26

- Place resting status and its timelapse action in the home layout above visibly disabled launches.
- Give the intro and sheets a clear foreground; align attribution and preserve the current visual identity.
- Expand touch targets, accommodate long labels and keep workshop/timelapse controls readable in both themes.
- Add emulator browser geometry journeys for EN/ES at 360/1280px with reduced motion.
- Stage the plan changelog entry in `docs/plan-updates/alpha9-show.patch`; no other checkout or deployment is changed.

## Admin sign-in journey repair — 2026-10-26

- Permit Google's static gapi loader and iframe scripts during emulator keeper sign-in;
  keep production OAuth pages, Auth APIs and Firestore traffic blocked.
- Require the popup to use the local Auth handler and assert the specific allowlist refusal;
  retain the allowlisted keeper's galaxy and membership dashboard checks.

## Automatic release and A4 cleanup — 2026-10-25

- Allocate shipping merge versions from PR milestone/work-package prefixes and free dotted successors;
  keep numeric semver order, explain fallbacks in PR forecasts,
  stamp the exact release tag into the build and confirm both version and commit in production.
- Reserve tags with collision retries and merged-PR lookup; resume exact-commit tags on retries,
  remove the manual package-version gate and reject
  shallow history, tag collisions and stale shipping releases. Include all current build/deploy inputs.
- Keep Windows emulator ownership through test completion and stop its full tree after success,
  failures or interruption; route rules tests through the same cleanup. POSIX retains emulators:exec.
- Retain the prior fix round's explicit tag fetch, index/config shipping regressions and admin/booth journey.
- Document the design, operational boundaries and exact portfolio receiver regex in
  `docs/automatic-releases.md`; portfolio's separate plan/CHANGELOG must record its receiver update.

## 1.0.0-alpha.3–8 — 2026-10-25, during the fair (operator's orders)

- alpha.3: release PR #13's fixes, which its merge had not released (the version had not been bumped); the release
  path ran install and build only.
- alpha.4: no launch limits; Firestore rules open to anyone, signed in or not.
- alpha.5: a late shared launch rewinds the replay to its last one-second mark instead of the checkpoint or genesis,
  so other screens update at once instead of freezing for seconds.
- alpha.6: confine every body (brake beyond 300, spring beyond 400) and cap the home view; rolled back in production
  to alpha.5 because stars and planets clustered.
- alpha.7: no notice when other bodies form a double system.
- alpha.8: light bodies lose only radial speed beyond 60 and feel a spring beyond 100; compact bodies feel only a
  conservative spring beyond 150; the whole-galaxy view shows up to 40 names on phones and 80 on desktop.

## 1.0.0-alpha.2.60–61 — 2026-10-25

- Route reserve-only founded systems through a funded admission home with a matching replay frame.
- Choose the nearby moon parent within its persisted home and explain accepted reroutes honestly.
- Log original launch errors and distinguish permission failures and player quotas in English/Spanish.
- Cover founded and central-fire planet, moon and comet launches with emulator and second-client regressions.

## 1.0.0-alpha.1 — Vivo

- Keep Home and Screen live through client-maintained Firestore sky shards without a stand.
- Elect one Beacon/laptop enrichment leader; document migration and operator credential setup.
- Invite creation in an empty sky, keep phone sound action-driven, and remove recurring booth notes.
- Fill the viewport, keep attribution in a small Credits dialog with one portfolio link.
- Preflight deploy CLI access before season writes; retain migration root causes and provide read-only inspection.
- Publish alpha tags as pre-releases and dispatch the exact published tag to portfolio.


## 1.0.2 — 2026-10-24

- Keep booth scenes uncovered under reduced motion and expire stationary shooting-star messages;
  add Chromium regressions and audit all reduced-motion rules.
- Let permanent object pages and the memory log span the page grid, so the 3D specimen is no longer
  squeezed into a narrow column on desktop; add a desktop layout regression.
- Reserve the software and asset rights for Alexander Kholodov, with UNLICENSED/private package
  metadata and third-party license preservation.
- Introduce the project to fair evaluators with real application screenshots, architecture,
  sourced CI evidence, Spanish summary and delivery PDF handoff.
- Align web, stand and shared package versions at 1.0.2.

These changes implement the operator’s 2026-10-23 decisions: keep testing and updating before
and during the fair, retain rollback, restrict reuse of the game, and deliver evaluator
README/PDF materials together. The portfolio plan of record is maintained in its separate repo;
its receiver and plan updates belong to the companion portfolio delivery.

## 1.0.1

Provisioning and fair startup instructions, including explicit stand/control initialization.
See [the v1.0.1 release](https://github.com/alexanderkholodov1/little-galaxy/releases/tag/v1.0.1)
and the historical implementation handoffs in `docs/`.
