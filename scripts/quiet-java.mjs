// The environment to start Firebase's emulators with, so no window opens on Windows. Firebase starts Java detached from any
// console, and the `java` that Oracle puts on the PATH is a launcher that starts the real one, which then opens a console
// of its own over whatever the person is doing. Here the real Java goes first on the PATH.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export const quietEnv = (from = process.env) => {
  const env = { ...from };
  if (process.platform !== 'win32') return env;
  const said = spawnSync('java', ['-XshowSettings:properties', '-version'], { encoding: 'utf8', windowsHide: true });
  const home = /java\.home = (.+)/.exec(said.stderr || '')?.[1].trim();
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path';
  if (home) env[key] = path.join(home, 'bin') + path.delimiter + env[key];
  return env;
};
