# Releases

Merging a pull request into `main` publishes it. There is no other step.

## The number

It is read from the title of the pull request, `vX.Y.Z: what it delivers`, or from a branch named `<origin>/toward-vX.Y.Z`.
The middle digit is for new capabilities and the last one for fixes; betas are `vX.Y.Z-beta.N`. A merge without a number, or with
one that is not above the newest release, fails. No number is typed in the code: a build that is not a release is named by
`git describe`.

A merge that touches only documents publishes nothing. The list of paths that do publish is in `scripts/check-release-version.js`.

## The pull request

It runs `pnpm check`, the rules, the interface, the live update test, acceptance, and the devices on the engines of Chrome,
Firefox and Safari. It also publishes a preview for seven days. **The preview uses the real database:** what is launched there
stays in the public galaxy. Pushing to a branch `rehearsal/**` runs the same checks and publishes nothing.

## What happens after the merge

1. **Tag.** The number is reserved as a tag on the exact commit.
2. **Build.** The site is built once, and the privacy check looks for secrets in every file of it.
3. **Rules.** The database rules and indexes are deployed.
4. **Candidate.** The same files go to a temporary address, where one browser launches a planet and another must see it. The planet
   is then removed. If this fails, nothing is published.
5. **Publication.** The GitHub release is created with the files and their checksums, and the portfolio's repository is told to
   publish that exact tag. This repository never deploys the public site itself.
6. **Confirmation.** The release waits until the public `version.json` shows the new version and commit, checks the
   administration page, and moves the Open Galaxy to the current simulation if it changed.

If a step fails, repair the cause and run the failed jobs again: the tag is kept and the release continues.

## Heavy files on Cloudflare

Firebase's free plan gives 10 GB of transfer a month, and past it every site of the project stops. So `scripts/files-host.mjs`
puts the scripts, the sky and the fonts on a Cloudflare Worker. The site keeps a copy of every file, for visitors who
cannot reach Cloudflare. The last five releases stay there, for pages still open and for rollbacks. If the upload fails, the release goes out
from the site alone, with a warning.
