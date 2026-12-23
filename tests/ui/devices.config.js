import base from './playwright.config.js';
// Every kind of screen on the engines of Chrome, Firefox and Safari: GALAXY_ENGINE picks one (scripts/test-devices.mjs).
const engine = process.env.GALAXY_ENGINE || 'chromium';
const launchOptions = {
  chromium: base.use.launchOptions,
  firefox: {firefoxUserPrefs: {'webgl.force-enabled': true, 'webgl.disabled': false}},
  webkit: {},
}[engine];
export default {...base, testMatch: 'devices.spec.js', timeout: 240000, outputDir: '../../.tmp/devices/results',
  fullyParallel: true, workers: 1,
  use: {...base.use, browserName: engine, headless: engine !== 'firefox' || !process.env.CI, launchOptions, trace: 'off'}};
