# DecentDraw MVP

DecentDraw is a decentralized-first Pictionary / skribbl-style game built as a monorepo. This version is a full end-to-end MVP: players can create or join rooms, auto-match, draw in real time, guess words, earn points, rotate turns, upload artwork metadata, and mint the finished sketch as an ERC-721 on a testnet or through a mock mode for demos. The UI is now localized in Chinese and includes a MoleDAO reward bridge where correct guesses grant XP and a tiny chance to drop `CUBER`.

## Workspace

```text
.
|-- apps
|   |-- node
|   |   `-- src
|   |-- nim-relay
|   |   `-- src
|   `-- web
|       `-- src
|-- contracts
|   |-- scripts
|   `-- src
|-- packages
|   `-- shared
|       `-- src
|-- .env.example
|-- eslint.config.mjs
|-- package.json
|-- README.md
`-- tsconfig.base.json
```

## Packages

- `apps/web`: Next.js frontend with Tailwind and Zustand. Includes the lobby, room UI, realtime canvas, chat, scoreboards, mint controls, wallet connect, and upload flow.
- `apps/node`: Authoritative gameplay relay. Handles typed event validation, matchmaking, room state, reconnection, turn rotation, scoring, rate-limited guess adjudication, mint candidate generation, and optional libp2p gossip bridging.
- `apps/nim-relay`: Nim relay bridge scaffold for future decentralized transport experiments. It speaks the same browser WebSocket protocol and is the handoff point for a Nim daemon or relay service.
- `packages/shared`: Canonical Zod schemas and TypeScript types for rooms, turns, strokes, chat, scores, mint candidates, and transport events.
- `contracts`: Hardhat-based ERC-721 minter contract for turn snapshots.

## Implemented MVP Features

- Create private rooms with room codes
- Auto-match into open matchmaking rooms
- Rejoin with the same player id after reconnect
- Turn-based gameplay with countdown, drawer rotation, and automatic round end
- Realtime stroke sync with brush, eraser, clear canvas, and local-first rendering
- Guess validation with close hints, repeat throttling, and simple anti-spam rate limits
- Score calculation for guessers and drawer bonuses
- MoleDAO internship platform reward bridge with XP payout and configurable tiny-probability `CUBER` drops
- Round snapshot creation and mint candidate generation
- IPFS upload abstraction with Pinata support and local mock storage fallback
- Wallet connection with injected wallets
- ERC-721 mint flow in mock mode or against a deployed contract
- Transport abstraction with `websocket`, `libp2p`, and `nim-relay` modes
- Node relay to libp2p gossip bridge for decentralized transport experiments

## What Is Real vs Mock

Real in this repo now:

- Full browser UI and room flow
- Shared typed protocol and schema validation
- Authoritative Node gameplay engine
- WebSocket transport
- Canvas stroke broadcasting
- Guess adjudication and score updates
- Local metadata upload endpoint
- Pinata upload integration
- Wallet connect with injected providers
- ERC-721 contract and frontend mint integration
- libp2p relay bridge inside the Node relay

Mock or scaffolded:

- Browser direct libp2p streams are not running yet; `libp2p` currently routes through the Node bridge
- Nim relay is scaffolded as a real integration point, but it is not part of the verified npm build
- Local mock upload is used when `PINATA_JWT` is absent
- Mock mint mode is used when `NEXT_PUBLIC_ENABLE_WEB3_MOCK=true` or no contract address is configured

## Quick Start

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment files:

   ```bash
   copy .env.example .env
   copy apps\web\.env.example apps\web\.env.local
   copy apps\node\.env.example apps\node\.env
   copy contracts\.env.example contracts\.env
   ```

3. Start the authoritative relay:

   ```bash
   npm run dev:node
   ```

4. Start the frontend:

   ```bash
   npm run dev:web
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## Hackathon Demo Flow

If you want the fastest local rehearsal flow:

1. Run `npm run demo:start`
2. Open [http://localhost:3000](http://localhost:3000)
3. Create a private room
4. Open the same URL in a second browser profile or private window
5. Join with the room code and start a round
6. Draw, guess, let the round reveal, then mint with mock mode or a live wallet

Useful helper commands:

- `npm run demo:status`: check whether the local relay and frontend are healthy
- `npm run demo:stop`: stop the local demo processes

Logs are written to `.demo/web.log` and `.demo/node.log`.

## Minting Modes

### Demo mode

Keep `NEXT_PUBLIC_ENABLE_WEB3_MOCK=true`. The app will:

- connect a mock wallet address when no injected wallet exists
- store uploaded metadata under `apps/web/public/mock-ipfs`
- generate mock `tokenId` and `txHash` values so the flow can be demoed end-to-end

### Real testnet mode

1. Set `NEXT_PUBLIC_ENABLE_WEB3_MOCK=false`.
2. Fill `contracts/.env` with a Sepolia RPC URL and deployer private key.
3. Deploy the contract:

   ```bash
   npm run deploy:sepolia --workspace @decentdraw/contracts
   ```

4. Put the deployed contract address in `apps/web/.env.local` as `NEXT_PUBLIC_CONTRACT_ADDRESS`.
5. Optionally add `PINATA_JWT` to `apps/web/.env.local` to upload metadata to Pinata.
6. Restart the frontend and mint with an injected wallet on Sepolia.

## MoleDAO Reward Bridge

The game relay now includes a configurable reward sync hook for the Web3 internship platform:

- `NEXT_PUBLIC_MOLEDAO_PLATFORM_URL`: frontend CTA link target, default `https://intern.moledao.io`
- `MOLEDAO_PLATFORM_API_URL`: backend base URL used by the Node relay
- `MOLEDAO_PLATFORM_API_KEY`: optional Bearer token for the reward sync endpoint
- `MOLEDAO_REWARD_XP_MULTIPLIER`: converts in-game score into XP
- `MOLEDAO_CUBER_DROP_RATE`: tiny chance to drop `CUBER` on a correct guess, default `0.005`

When `MOLEDAO_PLATFORM_API_URL` is not configured, the relay falls back to a mock reward mode so the demo remains fully playable offline. The expected integration endpoint is:

- `POST {MOLEDAO_PLATFORM_API_URL}/api/integrations/pictionary/reward`

## Transport Modes

- `websocket`: Default and verified mode. Browsers connect directly to the authoritative Node relay.
- `libp2p`: Browser still connects over WebSocket, but the Node relay can also forward events through libp2p gossip for peer or relay experimentation.
- `nim-relay`: Browser connects to a Nim relay endpoint that is intended to proxy or relay the same typed protocol. The scaffold lives in `apps/nim-relay`.

## Commands

- `npm run dev:web`: Start the Next.js app
- `npm run dev:node`: Start the Node relay
- `npm run demo:start`: Start the local demo relay and frontend in separate console windows
- `npm run demo:status`: Check local demo health and process ids
- `npm run demo:stop`: Stop the local demo processes
- `npm run build`: Build shared, node, contracts, and web
- `npm run lint`: Run ESLint across workspaces
- `npm run typecheck`: Run TypeScript checks across workspaces
- `npm run deploy:sepolia --workspace @decentdraw/contracts`: Deploy the minter contract to Sepolia

## Verification

The verified path for this repo is:

- web UI with Node relay over WebSocket
- optional Pinata upload
- mock mint or live contract mint from the browser
- optional libp2p bridge enabled in the Node relay

The Nim relay scaffold is included for future transport replacement, but it was not executed in this environment because a Nim toolchain is not available in the npm workspace build.
