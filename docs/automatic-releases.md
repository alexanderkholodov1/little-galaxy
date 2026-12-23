# Automatic releases from main

A shipping merge releases the number the pull request names, following CASPIAN's versioning
(caspian-kb `system/versioning.md`): he decides the number; nothing here invents one. No package
version, version file or manual tag is edited. A build that is not a release is named by
`git describe` from the last release (`1.1.0-21-g1a2b3c4`).

## The number

A new release is stable `vX.Y.Z` (the middle digit for new capabilities, the last for fixes to
production) or a beta `vX.Y.Z-beta.N`, whose hotfixes take `vX.Y.Z-beta.N.M`. It is read from:

1. the pull request's title, `vX.Y.Z: …` (where he names it);
2. else the target of the milestone branch, `<origin>/toward-vX.Y.Z`.

A hotfix branch (`<tag>-<NNN>-fix-<part>`) names only its origin, so its title carries the number.

| Request and existing tags | Result |
| --- | --- |
| Branch `v1.0.0-alpha.10.0-rc3/toward-v1.1.0` | `v1.1.0` |
| Title `v1.2.0-beta.1: First beta`, newest v1.1.0 | `v1.2.0-beta.1` |
| Title `v1.2.0-beta.1.1: Patch`, newest v1.2.0-beta.1 | `v1.2.0-beta.1.1` |
| No number, or an old-style `alpha`/`-rcN` number | fails: name the release |
| A number already released, or not above the newest release | fails, saying which |

The old `v1.0.0-alpha.N[.M...][-rcN]` tags stay valid history and are ordered below v1.1.0 by
numeric semver precedence (BigInt, so any size); the older stable v1.0.0 and v1.0.1 were a separate
line and take no part in ordering. If another merge takes the named number first, the release stops
and says so instead of choosing another.

## What a PR shows

One job runs the same `pnpm check` as local verification. Rehearsal pushes record a verdict artifact.
The captain runs `pnpm accept` locally before merge; GitHub has no preview or slow browser/emulator
jobs. Main resolves the merged PR and refreshes tags before reserving the final version, including
an exact `-rcN` request. The production rebuild stamps that allocated tag without a package edit.

## Merged PR metadata and tag reservation

On a main push, the allocator retrieves the PR associated with the exact event SHA, requiring
`merged_at`, `base.ref == main` and matching `merge_commit_sha`. It uses that PR's retained head
branch/title, including after branch deletion. GitHub documents the final merge SHA for merge,
squash and rebase methods in its [pull request API](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request).
The [commit-to-PR API](https://docs.github.com/en/rest/commits/commits#list-pull-requests-associated-with-a-commit)
is paginated and uses the workflow token with `pull-requests: read`. Ambiguous/malformed responses
and API failures fail loudly; a verified empty result means a direct push, which names no number and fails.
PR metadata is parsed as data and never interpolated into shell commands.

Each reservation refreshes remote tags and main. It refuses an old commit superseded by a newer
shipping merge before creating a tag. GitHub's create-ref API atomically reserves the chosen tag
on the exact SHA. A concurrent reservation collision refreshes/recalculates, up to five attempts;
unrelated authorization/network errors fail. Same-commit existing alpha tags are immutable receipts:
a retry resumes their release, even if PR metadata or newer tags have changed. Tags are never moved,
and a shipping merge never becomes a no-op because its package version was already published.
Keep main append-only and fetch-depth 0; shallow history fails closed.

## What causes a release

The full diff (including deletions and moves out of a shipping path) is checked. Inputs are:

| Paths | Reason |
| --- | --- |
| `apps/web/`, `packages/shared/` | Browser payload and shared contracts |
| `apps/stand/` | Reviewed rules/index deploy and galaxy migration |
| `firestore.rules`, `firestore.indexes.json`, `firebase.json` | Deployed database configuration |
| `scripts/`, `.github/workflows/` | Build, privacy, release, dispatch and verification machinery |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `patches/` | Dependency graph and tooling |
| `turbo.json`, root `tsconfig*.json` | Build configuration |

This filter is conservative: tests under these paths can also trigger a release. Docs-only changes
skip with an explicit summary. New build/deploy input locations must be added to the filter.
A push containing multiple commits considers the complete before→HEAD range and tags its final
commit. Missing/zero base SHA fails rather than guessing. Shipping merges always enter the release
workflow, including retries where the tag already exists on the same commit. This prevents the
PR #13 failure: a previously tagged package version can never suppress a shipping release.

## Build, deploy and confirmation

1. The merge workflow creates the tag on the event's exact SHA and calls reusable `release.yml`.
   A retry reuses that tag and resumes the release instead of skipping it. A tag push also invokes
   the same workflow; it must use the active numeric alpha line and main's first-parent history.
2. The guard verifies the exact tagged commit, main's first-parent membership, and that the tag
   sorts above active-line tags on earlier main commits. The immutable tag records the allocation.
   Every subsequent job checks out that exact commit. The release build passes `RELEASE_TAG` through Turbo into Vite; `createVersionFile`
   stamps its version without `v`, the full commit SHA and UTC build time into `version.json` and
   the runtime version constants. Release builds reject malformed tags and missing commit IDs.
   Any other build is named by `git describe`. Build caching remains disabled.
3. Build/privacy runs once. The artifact is `galaxy-dist-<tag>.tar.gz`, plus `version.json` and
   `SHA256SUMS`. The `little-galaxy-rules` environment then deploys rules/indexes and the migration with
   season restoration without manual review: the merge is the approval. No PR suite is repeated here.
4. Fresh-main guards before deployment, publication and dispatch reject a superseded shipping
   commit. Later docs-only merges do not block a release. Distinct merges have distinct orchestration
   groups and cannot silently replace one another there; the shared data-deploy concurrency group
   can still supersede a pending job. Cancelled/failed runs remain visible; recover the latest shipping
   release, rather than deploying an old commit over it. Rapid merges can supersede an older release
   before production; the latest shipping merge must finish green.
5. Publication verifies existing checksummed assets on retry and dispatches `galaxy-release` with
   the exact tag to portfolio. Only portfolio deploys the public production Hosting; this repository
   deploys only the data project Hosting site for the keeper admin. Its secrets,
   receiver validation and availability remain prerequisites; automatic numbering bypasses none.
6. The final step polls production `little-galaxy/version.json`, bypassing caches every five seconds
   for up to eight minutes. Both the exact released commit and stamped version must match. HTTP
   errors, missing/wrong metadata, dispatch failure or a failed portfolio deployment cannot report
   success. Timeout fails with `RELEASE NOT LIVE` and recovery guidance in the Actions summary.

Retry failed jobs after repairing their cause. If an existing published archive differs from a
rebuilt archive/checksum, publication refuses to overwrite it: recover the original checked artifact
or release the current main commit. Preserve the rules environment's branch restriction (no manual reviewer: the merge is the
approval), preview separation, privacy gate, and local phone/live-update acceptance checks.

## Portfolio receiver pattern

Both `isReleaseTag` implementations in portfolio's `scripts/assemble-games.mjs` and
`scripts/resolve-galaxy-release.mjs` must accept the following JavaScript regex (including dotted
numeric levels; the final lookahead prevents accepting a trailing newline):

```js
/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:alpha|beta)\.[1-9]\d*(?:\.(?:0|[1-9]\d*))*)?$(?![\s\S])/u
```

Examples: `v1.0.0-alpha.9`, `v1.0.0-alpha.9.4.1`, `v1.0.0-alpha.9.0.12`, and historical
`v1.0.1`. Reject `v1.0.0-alpha.09`, `v1.0.0-alpha.9.04` and `v1.0.0-alpha.9-a4`.
New releases are `vX.Y.Z` and `vX.Y.Z-beta.N[.M]`; the portfolio's receiver (`/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/`)
accepts them, checked on its main on 2026-12-21. This work does not change portfolio.
The local portfolio checkout inspected during this handoff selects its latest published release by
`published_at`, not semver; its broad tag regex already accepts dotted levels. Remote receiver state
is not certified here. This allocator independently enforces numeric semver precedence in the active
alpha line; exact-tag dispatch never relies on receiver latest selection.

## Validation boundary

Unit fixtures cover unchanged package versions, shipping/deletion/rename inputs, tag retries and
collisions, branch/title prefixes, numeric ordering, shallow history, PR forecasts, stale shipping
versus docs-only main, version stamping and production polling. Process fixtures cover Windows taskkill trees and
success/failure/signal cleanup. These do not certify native Windows Java teardown, deployed previews
or physical phones; the coordinator runs rules/UI twice in succession on Windows and verifies the
preview on real phones before live acceptance.

## RC1 verification and live safety

The current CI has one job running `pnpm check` (lint, typecheck, unit, physics, build/privacy).
Preview, browser and emulator jobs have been removed from GitHub. `pnpm accept` runs built-client
journeys locally against public production reads and isolated emulators; its SHA report is the
acceptance record. Rehearsal pushes retain their one-job verdict artifact.

The release builds verified frozen-record assets from anonymous public reads. After rules/indexes
and the exact client are released and the client is confirmed live, `open-sandbox` idempotently
creates/selects an open current-kernel galaxy. Activation is deliberately after client publication
so an older browser never receives a newly selected incompatible kernel before it can reload.
The original frozen generation is never relabelled, unfrozen or edited by this setup.

## Heavy files on Cloudflare

Firebase Hosting's free transfer (10 GB a month for the whole portfolio project) runs out with a public announcement,
and then every site of the project is disabled. So `scripts/files-host.mjs` puts the built client's scripts, sky and
fonts on the Cloudflare Worker `little-galaxy-files` (files only, no code; static requests are free and unlimited) and
points `index.html` and the font addresses there.

- A release uses the stable address and keeps the files of the last five releases, for open pages and rollbacks. It runs
  before the package is made, so the candidate tests what is published. A pull request gets an address of its own.
- The page, its styles, its worker, its data and the keeper's panel stay on the site. So does a copy of every file:
  a visitor whose browser cannot reach Cloudflare within four seconds plays from the site.
- It needs the secret `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") and the variable
  `CLOUDFLARE_ACCOUNT_ID`. Without them, or if the upload fails, the release goes out from the site alone and the
  workflow shows a warning: publish again once it is fixed, since that release spends Firebase's transfer.
