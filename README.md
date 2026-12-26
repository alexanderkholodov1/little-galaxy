# Little Galaxy

A 3D galaxy that everyone builds together, in the browser. Design a planet, a star or a black hole, throw it, and see which
orbit it finds. It stays in the sky for everyone who comes after you.

**[Play it](https://alexanderkholodov.web.app/little-galaxy/)** · on a phone or a computer, in English or Spanish, without
creating an account.

![The Open Galaxy on a computer: spiral arms around a bright centre, and the bodies people have launched](docs/img/galaxy.webp)

<p>
  <img src="docs/img/phone-galaxy.webp" width="300" alt="A solar system up close on a phone, with the name of who launched each planet">
  <img src="docs/img/phone-workshop.webp" width="300" alt="The workshop on a phone: a planet being designed, with its size, colours, clouds and rings">
</p>

## What you can do

- **Design a body.** Planets, gas giants, moons, stars, binaries, pulsars, black holes, nebulae, comets and asteroids,
  each with its own controls.
- **Throw it.** Pull back and release. The game predicts the path before you let go: an orbit, a fall or a long trip out.
- **Explore.** Look at one solar system up close or at the whole galaxy, and tap a body to know who launched it.
- **Watch the first galaxy being born.** The visitors of a fair made it live on October 25, 2026, and its timelapse replays
  every launch in order.

## Where it comes from

Little Galaxy was born for Be A Dragon 2026, a fair at Universidad San Francisco de Quito (USFQ), in Ecuador. Visitors
launched bodies from their phones and saw them arrive on the booth's screen. Version 1.1.0 opened it to everyone.

The [technical report](docs/delivery/Informe-Little-Galaxy.pdf), the [poster](docs/delivery/Poster-Little-Galaxy.pdf) and the
[slides](docs/delivery/Presentacion-Little-Galaxy.pdf) of the fair are in Spanish and describe the version shown that day.

## How it works

```mermaid
flowchart LR
  Player["Your browser<br>three.js + simulation"] -->|"a launch, checked by the rules"| Log[("Firestore<br>ordered log of launches")]
  Log -->|"live updates"| Others["Everyone else's browser<br>same log, same simulation"]
```

- **The database keeps launches, not positions.** Each launch is one entry in an ordered log. Every browser runs the same
  deterministic simulation over that log and reaches the same sky, so the galaxy needs no game server, and the timelapse is
  the same log played again.
- **The physics is real, made gentle.** Stars and black holes attract each other with a leapfrog integrator at a fixed step.
  Planets and moons travel on Kepler orbits around their host.
- **The rules decide what enters.** Firestore security rules refuse everything that is not explicitly allowed: who launches,
  how often, and in what order. A launch already accepted cannot be rewritten.
- **Old skies stay as they were.** When the physics changes, a recorded galaxy is still replayed with the version it was
  made with.

Built with JavaScript, [three.js](https://threejs.org/), Vite, TypeScript (shared code and administration) and Firebase
(Firestore and anonymous sign-in), all on the free plan.

| Folder | What it holds |
| --- | --- |
| `apps/web` | The game, the booth screen, the timelapse and the administration page |
| `apps/web/js/sim` | The simulation, with no dependency on the page |
| `packages/shared` | The launch log, its admission rules, names and shared types |
| `apps/stand` | Server-side administration tools, used by the releases |
| `firestore.rules` | What the database accepts |
| `tests`, `scripts` | Tests, checks and release tools |

## Run it

You need Node 22.18 or newer, pnpm 11 and, for the database emulators, Java 21.

```sh
pnpm install
pnpm exec playwright install   # browsers for the tests
pnpm check                     # lint, types, unit tests, physics and build
pnpm test:rules                # database rules, on local emulators
pnpm test:ui                   # the main paths, in a real browser
pnpm test:devices              # nine screens at eleven sizes
```

On Linux, `scripts/fair-local.sh` runs the whole game on your machine against the emulators, without touching the real
galaxy, and shares it with the phones on the same Wi-Fi.

A pull request to `main` runs every suite, with the device tests on the engines of Chrome, Firefox and Safari, and publishes
a preview. Merging it releases the version named in its title.

More detail in the [documentation](docs/README.md): physics, launch log, releases, performance and operation. What each version
changed is in the [changelog](CHANGELOG.md).

## Author

**Alexander Kholodov** · [Portfolio](https://alexanderkholodov.web.app/) ·
[LinkedIn](https://www.linkedin.com/in/alexanderkholodov1/) · [Instagram](https://www.instagram.com/alexanderkholodov1/) ·
[GitHub](https://github.com/alexanderkholodov1)

## License

Copyright (c) 2026 Alexander Kholodov. All rights reserved. You may read the source on GitHub; using, copying, changing or
distributing it needs written permission. See [LICENSE](LICENSE). Third-party components keep their own licenses.
