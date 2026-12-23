import { availablePort, runDemo } from './demo-emulators.mjs';
await runDemo('pnpm exec playwright test --config tests/ui/devices.config.js', { VITE_USE_EMULATORS: '1', GALAXY_UI_PORT: await availablePort() });
