# Launch log

A galaxy is an ordered list of accepted actions in Firestore. Positions are never stored as the truth: they come from
simulating the list ([physics](physics.md)). The shared code is `packages/shared/src/galaxy-store.ts`, and what the database
accepts is in `firestore.rules`.

## A launch, step by step

1. The browser saves the design with an identifier of its own, before sending anything.
2. A transaction reads the end of the log and gives the launch its moment: about 2.4 seconds ahead, and always after the previous
   one. If someone else launches first, the transaction reads again and takes a new moment.
3. The rules check it and write everything together: the action, the end of the log, the body and the player's record.
4. The other browsers normally receive the action before its moment arrives, so everyone sees it start together.

If the answer is lost, sending the same identifier again returns the launch already accepted instead of making another.

## Limits

- 2,048 bodies in a galaxy; a binary counts as two.
- One launch per second for each player.
- No daily limits of the game. Firestore's free plan has its own; when the day's quota is spent, the game says so and keeps the
  design.

## What the rules protect

- Everything not explicitly allowed is refused.
- An accepted action cannot be changed or deleted. Removing a body adds another action.
- Players write only their own record and bodies. Only administrators create, freeze or archive galaxies.
- A frozen galaxy accepts nothing more.
- Time comes from the server, never from the phone's clock.

The rules cannot simulate gravity, so a saved state is only a shortcut to open faster: the browser checks it against the log.

`pnpm test:rules` runs these cases against local emulators.
