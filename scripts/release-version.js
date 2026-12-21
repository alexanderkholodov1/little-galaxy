import { execFileSync } from 'node:child_process';

// Every tag the project has used: stable, beta and the old alpha (dotted levels, -rcN). New numbers: chooseReleaseVersion.
export const releaseTagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:alpha|beta)\.[1-9]\d*(?:\.(?:0|[1-9]\d*))*(?:-rc[1-9]\d*)?)?$(?![\s\S])/u;

export function validateReleaseTag(tag) {
  if (!releaseTagPattern.test(tag || '')) throw new Error('Release tag must be vX.Y.Z with optional alpha/beta dotted numeric levels and -rcN.');
  return tag;
}

// The release line: the v1.0.0-alpha milestones and every version from v1.1.0 on. Older stable tags (v1.0.0, v1.0.1)
// were a separate line and never take part in ordering.
function parseTag(tag) {
  const m = /^v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta)\.([\d.]+?))?(?:-rc(\d+))?$/u.exec(tag);
  return m && { core: [m[1], m[2], m[3]].map(BigInt), label: m[4], nums: m[5]?.split('.').map(BigInt) ?? [], rc: BigInt(m[6] || 0) };
}
export const isLineTag = tag => releaseTagPattern.test(tag || '') && (tag.startsWith('v1.0.0-alpha.') || (() => {
  const { core: [a, b] } = parseTag(tag);
  return a > 1n || (a === 1n && b >= 1n);
})());

// Semver precedence on exact integers (arbitrarily large): the core, then a release above its prereleases, alpha below
// beta, numeric identifiers in order, a longer equal-prefix prerelease later, and an -rcN after the same version without it.
const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
export function compareTags(a, b) {
  if (!isLineTag(a) || !isLineTag(b)) throw new Error('Only release-line tags (v1.0.0-alpha.*, v1.1.0 and later) can be compared.');
  const l = parseTag(a), r = parseTag(b);
  for (let i = 0; i < 3; i++) if (l.core[i] !== r.core[i]) return cmp(l.core[i], r.core[i]);
  if (!l.label !== !r.label) return l.label ? -1 : 1;
  if (l.label !== r.label) return l.label === 'alpha' ? -1 : 1;
  for (let i = 0; i < Math.min(l.nums.length, r.nums.length); i++) if (l.nums[i] !== r.nums[i]) return cmp(l.nums[i], r.nums[i]);
  return Math.sign(l.nums.length - r.nums.length) || cmp(l.rc, r.rc);
}

export function newestTag(tags) {
  return tags.filter(isLineTag).sort(compareTags).at(-1);
}

// CASPIAN versioning (caspian-kb system/versioning.md): he decides the number, and nothing here invents one.
// A new release is stable vX.Y.Z or a beta vX.Y.Z-beta.N, whose fixes take vX.Y.Z-beta.N.M; the old alpha and -rc
// tags stay valid history, ordered above, but no new number uses them.
const NUMBER = String.raw`v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-beta\.[1-9]\d*(?:\.(?:0|[1-9]\d*))*)?`;
// The number a merge releases: the pull request's title "vX.Y.Z: …" (where he names it), else the target of a
// milestone branch "<origin>/toward-vX.Y.Z". A hotfix branch "<tag>-<NNN>-fix-<part>" names only its origin.
export function requestedVersion({ branch = '', title = '' } = {}) {
  const fromTitle = title.match(new RegExp(`^(${NUMBER})(?=:|\\s|$)`, 'u'))?.[1];
  if (fromTitle) return fromTitle;
  return branch.match(new RegExp(`/toward-(${NUMBER})(?=$|[-/])`, 'u'))?.[1];
}

export function chooseReleaseVersion(tags, request = {}) {
  const tag = requestedVersion(request), newest = newestTag(tags);
  if (!tag || !isLineTag(tag)) {
    throw new Error('Name the release: title the pull request "vX.Y.Z: …" or merge a milestone branch "<origin>/toward-vX.Y.Z".');
  }
  if (tags.includes(tag)) throw new Error(`${tag} is already released; name the next number in the pull request's title.`);
  if (newest && compareTags(tag, newest) <= 0) throw new Error(`${tag} must be above the newest release ${newest}.`);
  return { tag, reason: `Release ${tag}, as the pull request names it.` };
}

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function requireFullHistory(cwd) {
  if (git(['rev-parse', '--is-shallow-repository'], cwd) !== 'false') throw new Error('Release planning requires full git history (fetch-depth: 0).');
}
