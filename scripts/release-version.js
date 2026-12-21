import { execFileSync } from 'node:child_process';

// Existing stable/beta tags remain valid; alpha identifiers may have dotted numeric levels.
export const releaseTagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:alpha|beta)\.[1-9]\d*(?:\.(?:0|[1-9]\d*))*(?:-rc[1-9]\d*)?)?$(?![\s\S])/u;

export function validateReleaseTag(tag) {
  if (!releaseTagPattern.test(tag || '')) throw new Error('Release tag must be vX.Y.Z with optional alpha/beta dotted numeric levels and -rcN.');
  return tag;
}

// The release line: the v1.0.0-alpha milestones and every version from v1.1.0 on. Older stable tags (v1.0.0, v1.0.1)
// were a separate line and never take part in allocation or ordering.
function parseTag(tag) {
  const m = /^v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta)\.([\d.]+?))?(?:-rc(\d+))?$/u.exec(tag);
  return m && { core: [m[1], m[2], m[3]].map(BigInt), label: m[4], nums: m[5]?.split('.').map(BigInt) ?? [], rc: BigInt(m[6] || 0) };
}
export const isLineTag = tag => releaseTagPattern.test(tag || '') && (tag.startsWith('v1.0.0-alpha.') || (() => {
  const { core: [a, b] } = parseTag(tag);
  return a > 1n || (a === 1n && b >= 1n);
})());

export function versionPrefix(text = '') {
  const tag = text.match(/^(v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:alpha|beta)\.[1-9]\d*(?:\.(?:0|[1-9]\d*))*)?(?:-rc[1-9]\d*)?)(?=$|[-/:\s])/u)?.[1];
  return tag && isLineTag(tag) ? tag : undefined;
}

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

function nextChild(base, tags) {
  if (base.includes('-rc')) {
    const parent = base.replace(/-rc\d+$/u, '');
    let rc = BigInt(base.split('-rc')[1]) + 1n;
    while (tags.includes(`${parent}-rc${rc}`)) rc++;
    return `${parent}-rc${rc}`;
  }
  const { core, label } = parseTag(base);
  if (!label) { // a stable release merged again: its next free patch
    let patch = core[2] + 1n;
    while (tags.includes(`v${core[0]}.${core[1]}.${patch}`)) patch++;
    return `v${core[0]}.${core[1]}.${patch}`;
  }
  let next = 1n;
  for (const tag of tags.filter(isLineTag)) {
    if (!tag.startsWith(base + '.')) continue;
    const sibling = BigInt(tag.slice(base.length + 1).split('.')[0].split('-rc')[0]) + 1n;
    if (sibling > next) next = sibling;
  }
  return `${base}.${next}`;
}

export function chooseReleaseVersion(tags, { branch = '', title = '' } = {}) {
  const requested = versionPrefix(branch) || versionPrefix(title);
  const newest = newestTag(tags);
  if (requested && !tags.includes(requested) && (!newest || compareTags(requested, newest) > 0)) {
    return { tag: requested, reason: `Use the free PR version ${requested}.` };
  }
  // An existing milestone remains the parent for its repeated merges (.9.1, .9.2).
  // A sibling or older milestone does not: that request falls back under newest.
  if (requested && tags.includes(requested) && (!newest || newest === requested || newest.startsWith(requested + '.'))) {
    return { tag: nextChild(requested, tags), reason: `${requested} already exists; use its next free dotted level.` };
  }
  const tag = newest ? nextChild(newest, tags) : 'v1.0.0-alpha.1';
  return { tag, reason: requested
    ? `Requested ${requested} is lower than newest ${newest}; fall back to ${tag}.`
    : newest ? `No PR version prefix; continue below newest ${newest}.` : 'No release-line tags or PR prefix; begin at v1.0.0-alpha.1.' };
}

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function requireFullHistory(cwd) {
  if (git(['rev-parse', '--is-shallow-repository'], cwd) !== 'false') throw new Error('Release planning requires full git history (fetch-depth: 0).');
}
