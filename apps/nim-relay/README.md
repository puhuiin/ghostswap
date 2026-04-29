# Nim Relay Bridge

This folder is the replacement point for a Nim-based relay or peer daemon.

## Goal

The browser-facing transport protocol stays identical to the Node relay protocol:

- WebSocket messages are JSON transport events
- the authoritative game engine can remain in `apps/node`
- a Nim process can proxy, relay, batch, or eventually host parts of the network stack

## Intended Modes

- Proxy mode: browser connects to Nim, Nim forwards to the Node relay
- Relay mode: Nim batches, filters, or authenticates transport events
- Future peer mode: Nim hosts libp2p streams, gossip, discovery, or NAT traversal helpers

## Files

- `decentdraw_nim_relay.nimble`: Nimble package definition
- `src/relay.nim`: lightweight WebSocket bridge scaffold
- `.env.example`: relay environment variables

## Run

Once Nim and Nimble are installed:

```bash
cd apps/nim-relay
copy .env.example .env
nimble install -d
nim c -r src/relay.nim
```

Set `NEXT_PUBLIC_NIM_WS_URL` in `apps/web/.env.local` to the Nim relay endpoint and choose the `nim-relay` transport on the home page.
