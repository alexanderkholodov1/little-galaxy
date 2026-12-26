# Operation

## Administration

It is at `/little-galaxy/admin`, with Google sign-in. Signing in gives no rights by itself: the verified address must be in the
document `config/admins` of the database, which only the project's owner can edit. Google sign-in does not work on previews.

From there an administrator creates galaxies, chooses the public one, freezes or archives them, and removes a body. Removing a
body downloads a copy of the galaxy first. While the page stays open it saves a verified state of the active galaxy from time to
time, so newcomers open it faster.

**Names of its elements start with `keeper-`.** They used to start with `ad-`, and ad blockers hid the whole page.
`pnpm test:blockers` checks it with a real list.

## Switches without a release

The workflow **Operate the sky** in GitHub Actions turns launches or edits on and off, and closes or opens the season.

## Booth screen

`/little-galaxy/screen` shows the active galaxy with a QR code to join. It never writes to the database. Press **F** for full
screen and **N** to hide or show names. The screen remembers the choice.

## Timelapse

`/little-galaxy/timelapse?g=<galaxy>` replays a frozen galaxy from its first launch. The fair is `bad-2026`.

## Rollback

The public site is deployed by the portfolio's repository, and the rollback is there too: `pnpm run rollback --dry-run`, then
`pnpm run rollback`. It restores the previous site, not the database rules: those go back with a new release. If the release
changed the simulation, an older site cannot open the migrated galaxy; publish a fix instead.

## Launch test on a public address

`pnpm accept:live <address>` launches a real planet and removes it. The body disappears, but both actions stay in the galaxy's log
forever, so use it only when needed. It needs the database's administration key in `GOOGLE_APPLICATION_CREDENTIALS`.
