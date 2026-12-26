# AGENTS.md: rules for every agent that works in this repository

Little Galaxy is a shared 3D galaxy that everyone builds together in the browser. `README.md` says what it is and `docs/` how it
works. The pending work and the ideas are in the owner's knowledge base (caspian-kb, `projects/little-galaxy/`), not here.

1. **Work on a branch.** Never push to `main` or merge into it: the owner merges. Ask before opening a pull request.
2. **A merge is a release.** The pull request is titled `vX.Y.Z: what it delivers`. See `docs/releases.md`.
3. **Commits are authored as the owner,** without AI co-author lines. A message says what changes, not how the work went.
4. **English** in code, comments, documents and commits. Every text of the game exists in English and Spanish.
5. **This repository never deploys the public site.** The portfolio's repository does, from an exact tag. Only previews and release
   candidates, on temporary addresses, are deployed from here.
6. **Secrets.** The database's administration key is only for the server side (`apps/stand`), used by its path in
   `GOOGLE_APPLICATION_CREDENTIALS`. Never print it, commit it or put it in the site. The web configuration of Firebase is public by
   design.
7. **Database rules refuse by default,** and every path has a test in `tests/rules`. They are deployed only by a release.
8. **Free plans only.** No Cloud Functions.
9. **Never reserve a public name without asking.**
10. **An update must not break an open game:** someone may be designing a body, and the booth screen may be running.
11. **The physics has an identity.** Changing a file of `apps/web/js/sim` needs a new one, and recorded galaxies keep theirs. Read
    `docs/physics.md` first.
12. **Prove it where it is used.** Try the preview, and say plainly what was not tried on a real phone.
13. **Documents describe the game as it is today.** A change that makes one false corrects it in the same pull request. Reports of
    work done, plans and handoffs do not go in this repository.
