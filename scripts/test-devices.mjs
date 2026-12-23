import { availablePort, runDemo } from './demo-emulators.mjs';
// GALAXY_PART (1/3, 2/3...) runs one part of the matrix, so several machines share it.
const part = /^\d+\/\d+$/u.test(process.env.GALAXY_PART ?? '') ? ` --shard=${process.env.GALAXY_PART}` : '';
await runDemo(`pnpm exec playwright test --config tests/ui/devices.config.js${part}`, { VITE_USE_EMULATORS: '1', GALAXY_UI_PORT: await availablePort() });
