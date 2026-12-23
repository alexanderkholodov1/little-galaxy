import { validateReleaseTag } from '../../scripts/release-version.js';

export const firebaseEnvKeys = [
  'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_APP_ID',
];

// Every Vite build ships deployable assets, including builds using a custom mode.
export function assertProductionEnv(command, mode, env) {
  if (command !== 'build') return;
  if (env.VITE_USE_EMULATORS !== undefined) throw new Error(`Emulators are forbidden in a ${mode} build.`);
  const missing = firebaseEnvKeys.filter((key) => typeof env[key] !== 'string' || !env[key].trim());
  if (missing.length) throw new Error(`Missing Firebase build configuration: ${missing.join(', ')}`);
}

export function createVersionFile(pkg, env, git, describe = () => { throw new Error('No git describe'); }) {
  let commit = env.GITHUB_SHA || null;
  if (!commit) {
    try { commit = git().trim() || null; } catch { /* Archives may have no git metadata. */ }
  }
  // A release is its tag; any other build is named from the last release by git describe (v1.1.0-21-g1a2b3c4), never
  // by a number typed into the code (caspian-kb system/versioning.md).
  let version = env.RELEASE_TAG ? validateReleaseTag(env.RELEASE_TAG).slice(1) : null;
  if (!version) { try { version = describe().trim().replace(/^v/u, '') || null; } catch { /* Archives may have no git metadata. */ } }
  version ??= 'unreleased';
  if (env.RELEASE_TAG && !/^[a-f0-9]{40}$/u.test(commit || '')) throw new Error('Release builds require a full commit SHA.');
  return { version, commit, builtAt: new Date().toISOString() };
}
