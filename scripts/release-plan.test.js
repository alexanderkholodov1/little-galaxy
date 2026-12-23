import { expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chooseReleaseVersion, compareTags, git, isLineTag, requireFullHistory } from './release-version.js';
import { isPrerelease, verifyTaggedCommit } from './verify-release.js';

it.each([
  [{ branch: 'v1.0.0-alpha.10.0-rc3/toward-v1.1.0' }, 'v1.1.0'],
  [{ branch: 'v1.1.0/toward-v1.2.0', title: 'Galaxy of systems' }, 'v1.2.0'],
  [{ branch: 'v1.1.0/toward-v1.2.0', title: 'v1.2.0-beta.1: First beta' }, 'v1.2.0-beta.1'],
  [{ branch: 'v1.2.0-beta.1-014-fix-sky', title: 'v1.2.0-beta.1.1: Patch' }, 'v1.2.0-beta.1.1'],
  [{ branch: 'v1.1.0-014-fix-sky', title: 'v1.1.1: Patch' }, 'v1.1.1'],
  [{ title: 'v1.1.0 Public release' }, 'v1.1.0'],
])('releases the number the pull request names: %j', (request, expected) => {
  const tags = ['v1.0.1', 'v1.0.0-alpha.10.0-rc3', 'v1.0.0-alpha.9'];
  if (expected.startsWith('v1.2.0') || expected === 'v1.1.1') tags.push('v1.1.0');
  if (expected === 'v1.2.0-beta.1.1') tags.push('v1.2.0-beta.1');
  const plan = chooseReleaseVersion(tags, request);
  expect(plan.tag).toBe(expected);
  for (const tag of tags.filter(isLineTag)) expect(compareTags(plan.tag, tag)).toBeGreaterThan(0);
});
it.each([
  [{}, 'Name the release'],
  [{ branch: 'v1.0.0-alpha.10.0-rc3/42-polish-sky' }, 'Name the release'],
  [{ title: 'v1.0.0-alpha.11: The old line' }, 'Name the release'],
  [{ title: 'v1.0.0-alpha.10.0-rc4: An rc' }, 'Name the release'],
  [{ title: 'Fix v1.1.0' }, 'Name the release'],
  [{ title: 'v1.1.0: Again' }, 'already released'],
  [{ title: 'v1.0.9: Below' }, 'Name the release'],
  [{ title: 'v1.1.0-beta.3: Below the release' }, 'must be above the newest release v1.1.0'],
])('never invents a number: %j', (request, message) => {
  expect(() => chooseReleaseVersion(['v1.0.0-alpha.10.0-rc3', 'v1.1.0'], request)).toThrow(message);
});
it.each([
  ['v1.0.0-alpha.9', 'v1.0.0-alpha.10'],
  ['v1.0.0-alpha.9.2', 'v1.0.0-alpha.9.10'],
  ['v1.0.0-alpha.9', 'v1.0.0-alpha.9.0'],
  ['v1.0.0-alpha.9.2.99', 'v1.0.0-alpha.9.3'],
  ['v1.0.0-alpha.9007199254740992', 'v1.0.0-alpha.9007199254740993'],
  ['v1.0.0-alpha.10.0-rc3', 'v1.1.0'],
  ['v1.1.0-alpha.3', 'v1.1.0-beta.1'],
  ['v1.1.0-beta.9', 'v1.1.0'],
  ['v1.1.0', 'v1.1.1'],
  ['v1.9.0', 'v1.10.0'],
  ['v1.1.0', 'v2.0.0'],
])('orders %s below %s using numeric semver precedence', (a, b) => {
  expect(compareTags(a, b)).toBe(-1);
  expect(compareTags(b, a)).toBe(1);
  expect(compareTags(a, a)).toBe(0);
});
it.each(['v1.0.0-alpha.1', 'v1.0.0-alpha.9.4.1', 'v2.3.0-beta.2'])('marks %s as a prerelease', tag => {
  expect(isPrerelease(tag)).toBe(true);
});
it.each(['v1.2.3', 'v0.0.1'])('marks %s as stable', tag => expect(isPrerelease(tag)).toBe(false));

it('rejects PR-side releases, non-increasing main tags and shallow history', async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'galaxy-release-milestone-'));
  const run = (...args) => git(args, cwd);
  const commit = async name => {
    await writeFile(path.join(cwd, name), name);
    run('add', '.'); run('commit', '-m', name);
  };
  try {
    run('init', '-b', 'main'); run('config', 'user.name', 'Fixture'); run('config', 'user.email', 'fixture@example.invalid');
    await commit('base'); run('tag', 'v1.0.0-alpha.8');
    run('checkout', '-b', 'feature'); await commit('feature');
    const side = run('rev-parse', 'HEAD');
    run('checkout', 'main'); await commit('docs'); run('merge', '--no-ff', 'feature', '-m', 'merge');
    run('update-ref', 'refs/remotes/origin/main', 'HEAD');
    run('tag', 'v1.0.0-alpha.9', side); run('checkout', side);
    expect(() => verifyTaggedCommit('v1.0.0-alpha.9', cwd)).toThrow('first-parent history of main');
    run('checkout', 'main'); run('tag', 'v1.0.0-alpha.7');
    expect(() => verifyTaggedCommit('v1.0.0-alpha.7', cwd)).toThrow('NON-INCREASING RELEASE');
    run('tag', 'v1.0.0-alpha.10');
    expect(verifyTaggedCommit('v1.0.0-alpha.10', cwd)).toBe(run('rev-parse', 'HEAD'));
    run('tag', 'v1.0.1');
    expect(() => verifyTaggedCommit('v1.0.1', cwd)).toThrow('release line');
    await commit('public'); run('update-ref', 'refs/remotes/origin/main', 'HEAD'); run('tag', 'v1.1.0');
    expect(verifyTaggedCommit('v1.1.0', cwd)).toBe(run('rev-parse', 'HEAD'));
    await writeFile(path.join(cwd, '.git/shallow'), run('rev-parse', 'HEAD') + '\n');
    expect(() => requireFullHistory(cwd)).toThrow('full git history');
  } finally { await rm(cwd, { recursive: true, force: true }); }
});
