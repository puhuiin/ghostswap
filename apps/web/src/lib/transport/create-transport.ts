import type { TransportAdapter, TransportKind } from "@decentdraw/shared";

import { appEnv } from "@/lib/env";
import { WebSocketTransport } from "@/lib/transport/websocket-transport";

class Libp2pBridgeTransport extends WebSocketTransport {
  public constructor() {
    super(appEnv.nodeWsUrl, "libp2p", "libp2p");
  }
}

class NimRelayTransport extends WebSocketTransport {
  public constructor() {
    super(appEnv.nimWsUrl, "nim-relay", "nim-relay");
  }
}

export function createTransport(kind: TransportKind): TransportAdapter {
  if (kind === "libp2p") {
    return new Libp2pBridgeTransport();
  }

  if (kind === "nim-relay") {
    return new NimRelayTransport();
  }

  return new WebSocketTransport(appEnv.nodeWsUrl);
}
