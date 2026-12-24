import { runDemo } from './demo-emulators.mjs';
await runDemo(`node scripts/run-tsx.mjs scripts/load-launches.ts ${process.argv.slice(2).join(' ')}`);
