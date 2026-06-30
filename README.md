# Crossroads & Coin

Crossroads & Coin is an original, browser-based property board game for 2–6 friends. This repository contains the first playable real-time MVP: create or join a room, roll, move, buy places, pay rent and fees, draw Town Dispatch cards, become bankrupt, and play until one player remains.

The setting, 24-space board, districts, property names, card copy, prices, visual design, and game title were created for this project. The UI uses CSS rather than third-party game artwork.

## Stack and structure

```text
apps/
  client/             React + Vite browser client
  server/             Express + Socket.IO authoritative server
packages/
  game-engine/        Framework-independent rules, types, and Vitest tests
```

TypeScript is used throughout. Active rooms are stored in server memory and disappear when the server restarts.

The client only sends commands (`START_GAME`, `ROLL_DICE`, `BUY_PROPERTY`, and `END_TURN`). The server derives the player from the socket, generates random dice/card results, applies the command through `packages/game-engine`, stores the new state, and broadcasts it. The client never submits or mutates game state.

## Requirements

- Node.js 20 or newer
- pnpm 9 or newer (the project records pnpm 11.7.0)

## Install and run

From the repository root:

```bash
pnpm install
pnpm dev
```

Then open [http://localhost:5173](http://localhost:5173) on each player's PC. One player creates a room and shares its five-character code; the others join with that code. The host can start once at least two players are present.

The development command starts all three workspaces in watch mode:

- Client: `http://localhost:5173`
- Server: `http://localhost:3001`
- Health check: `http://localhost:3001/health`

For LAN play, expose both ports on the host machine, set `VITE_SERVER_URL` to the host's reachable server URL when starting/building the client, and set the server's `CLIENT_ORIGIN` to the reachable client origin.

## Test and build

```bash
pnpm test
pnpm typecheck
pnpm build
```

`pnpm test` runs the engine's deterministic Vitest suite. Randomness is injected into the engine, so movement, cards, rent, and bankruptcy can be tested without flaky dice rolls.

After a production build, `pnpm --filter @crossroads/server start` runs the compiled server. The client output is in `apps/client/dist` and can be served by any static host.

## MVP rules

- Every player starts at Lantern Gate with 700 coins.
- On a turn, roll two six-sided dice and move around the 24-space board.
- Passing Lantern Gate awards 120 coins.
- An unowned place may be bought or declined.
- Landing on another player's place automatically pays its listed rent.
- Fees and Town Dispatch cards apply immediately.
- A player who cannot cover a payment gives any remaining cash to the creditor (when applicable), releases their properties, and becomes bankrupt.
- Turns skip bankrupt players. The last solvent player wins.

## Current MVP limits

- Rooms and games are not persisted.
- Refresh/reconnect recovery is not implemented yet; keep the game tab open.
- Players cannot join after a game begins.
- There is no account system, spectator mode, chat, trading, building, or custom room configuration.
- The server trusts its own process memory, so horizontal scaling requires shared room storage later.

## Sensible next steps

1. Add reconnect tokens and a grace period for disconnected players.
2. Add Socket.IO integration tests and browser-level multiplayer tests to CI.
3. Persist rooms and completed-game summaries in Redis or a database.
4. Add room options, private invitations, spectators, and rematches.
5. Expand original mechanics with property upgrades, player-to-player offers, and more event decks.
6. Add accessibility passes, sound controls, responsive phone layouts, and deployable container configuration.
