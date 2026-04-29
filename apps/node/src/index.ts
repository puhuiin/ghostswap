import "dotenv/config";

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

import {
  createTransportEvent,
  parseTransportEvent,
  type TransportEvent,
  type TransportKind
} from "@decentdraw/shared";
import { WebSocketServer, type WebSocket } from "ws";

import { serverConfig } from "./config.js";
import { GameEngine, type EngineResponse } from "./game/engine.js";
import { Libp2pRelayBridge } from "./transports/libp2p-relay.js";

type ClientState = {
  id: string;
  socket: WebSocket;
  roomId?: string;
  playerId?: string;
  transportKind: TransportKind;
};

const engine = new GameEngine();
const clients = new Map<string, ClientState>();
const playerClients = new Map<string, Set<string>>();

function addPlayerClient(playerId: string, clientId: string) {
  const clientIds = playerClients.get(playerId) ?? new Set<string>();
  clientIds.add(clientId);
  playerClients.set(playerId, clientIds);
}

function removePlayerClient(playerId: string, clientId: string) {
  const clientIds = playerClients.get(playerId);

  if (!clientIds) {
    return;
  }

  clientIds.delete(clientId);

  if (clientIds.size === 0) {
    playerClients.delete(playerId);
  }
}

function send(socket: WebSocket, event: TransportEvent) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(event));
  }
}

function sendToPlayer(playerId: string, event: TransportEvent) {
  const clientIds = playerClients.get(playerId);

  if (!clientIds) {
    return;
  }

  for (const clientId of clientIds) {
    const client = clients.get(clientId);

    if (client) {
      send(client.socket, event);
    }
  }
}

function sendSync(roomId: string, playerId: string) {
  const clientIds = playerClients.get(playerId);

  if (!clientIds) {
    return;
  }

  for (const clientId of clientIds) {
    const client = clients.get(clientId);

    if (!client) {
      continue;
    }

    const syncEvent = engine.buildRoomSync(roomId, playerId, client.transportKind);

    if (syncEvent) {
      send(client.socket, syncEvent);
    }
  }
}

function applyEngineResponse(response: EngineResponse, sourceClientId?: string) {
  if (response.bind && sourceClientId) {
    const client = clients.get(sourceClientId);

    if (client) {
      client.roomId = response.bind.roomId;
      client.playerId = response.bind.playerId;
      addPlayerClient(response.bind.playerId, sourceClientId);
    }
  }

  if (response.unbind && sourceClientId) {
    const client = clients.get(sourceClientId);

    if (client?.playerId) {
      removePlayerClient(client.playerId, sourceClientId);
    }

    if (client) {
      client.roomId = undefined;
      client.playerId = undefined;
    }
  }

  for (const dispatch of response.dispatches) {
    const instruction =
      "kind" in dispatch
        ? {
            event: dispatch,
            roomId: dispatch.roomId
          }
        : dispatch;

    if (instruction.targetPlayerIds) {
      for (const playerId of instruction.targetPlayerIds) {
        sendToPlayer(playerId, instruction.event);
      }
      continue;
    }

    if (instruction.roomId) {
      const roomPlayerIds = engine.getRoomPlayerIds(instruction.roomId);

      for (const playerId of roomPlayerIds) {
        if (instruction.excludePlayerIds?.includes(playerId)) {
          continue;
        }

        sendToPlayer(playerId, instruction.event);
      }
    }
  }

  for (const syncTarget of response.syncTargets) {
    for (const playerId of syncTarget.playerIds) {
      sendSync(syncTarget.roomId, playerId);
    }
  }
}

const libp2pBridge = new Libp2pRelayBridge({
  enabled: serverConfig.libp2pEnabled,
  topic: serverConfig.libp2pTopic,
  port: serverConfig.libp2pPort,
  onEvent: (event) => {
    const playerIds = engine.getRoomPlayerIds(event.roomId);
    for (const playerId of playerIds) {
      sendToPlayer(playerId, event);
    }
  }
});

const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify({
        ok: true,
        ...engine.getHealth(),
        peers: clients.size,
        transport: "websocket-relay",
        libp2pEnabled: serverConfig.libp2pEnabled
      })
    );
    return;
  }

  response.writeHead(404, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ ok: false }));
});

const wss = new WebSocketServer({ server });

wss.on("connection", (socket, request) => {
  const clientId = randomUUID();
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const requestedTransport = url.searchParams.get("transport");
  const transportKind: TransportKind =
    requestedTransport === "libp2p" || requestedTransport === "nim-relay"
      ? requestedTransport
      : "websocket";

  clients.set(clientId, {
    id: clientId,
    socket,
    transportKind
  });

  send(
    socket,
    createTransportEvent({
      kind: "transport:ready",
      roomId: "transport",
      source: "server",
      payload: {
        clientId,
        transport: transportKind
      }
    })
  );

  socket.on("message", async (raw) => {
    try {
      const event = parseTransportEvent(JSON.parse(raw.toString()));
      const response = engine.handleEvent(event);

      applyEngineResponse(response, clientId);

      if (serverConfig.libp2pEnabled && event.source !== "relay") {
        await libp2pBridge.publish({
          ...event,
          source: "relay"
        });
      }
    } catch (error) {
      send(
        socket,
        createTransportEvent({
          kind: "room:error",
          roomId: "transport",
          source: "server",
          payload: {
            code: "invalid_event",
            message: error instanceof Error ? error.message : "Invalid event payload",
            recoverable: true
          }
        })
      );
    }
  });

  socket.on("close", () => {
    const client = clients.get(clientId);

    if (client?.playerId) {
      removePlayerClient(client.playerId, clientId);

      if (!playerClients.has(client.playerId) && client.roomId) {
        applyEngineResponse(engine.disconnectPlayer(client.roomId, client.playerId));
      }
    }

    clients.delete(clientId);
  });
});

server.listen(serverConfig.port, serverConfig.host, async () => {
  await libp2pBridge.start();
  console.log(`DecentDraw relay listening on http://${serverConfig.host}:${serverConfig.port}`);
});
