"use client";

import { create } from "zustand";

import {
  createTransportEvent,
  type GameSettings,
  type GuessResult,
  type MintCandidate,
  type Player,
  type RoomSnapshot,
  type RoomVisibility,
  type Stroke,
  type StrokeTool,
  type TransportAdapter,
  type TransportEvent,
  type TransportKind
} from "@decentdraw/shared";

import { createTransport } from "@/lib/transport/create-transport";

type RoomIntent = "create" | "join" | "matchmake";

type BrushState = {
  color: string;
  size: number;
  tool: StrokeTool;
};

type RoomStoreState = {
  connectionState: "idle" | "connecting" | "connected" | "error";
  error?: string;
  clientId?: string;
  roomId?: string;
  roomCode?: string;
  transportKind: TransportKind;
  snapshot?: RoomSnapshot;
  strokes: Stroke[];
  brush: BrushState;
  lastGuessResult?: GuessResult;
  mintCandidate?: MintCandidate;
  transport?: TransportAdapter;
  connect: (args: {
    roomId: string;
    roomCode?: string;
    visibility: RoomVisibility;
    intent: RoomIntent;
    player: Player;
    settings: GameSettings;
    transportKind: TransportKind;
  }) => Promise<void>;
  disconnect: () => Promise<void>;
  setBrush: (brush: Partial<BrushState>) => void;
  sendGuess: (playerId: string, roomId: string, body: string) => Promise<void>;
  sendStroke: (roomId: string, stroke: Stroke) => Promise<void>;
  clearCanvas: (roomId: string, playerId: string) => Promise<void>;
  startGame: (roomId: string, playerId: string, settings?: Partial<GameSettings>) => Promise<void>;
  updateWallet: (roomId: string, playerId: string, walletAddress: string) => Promise<void>;
  setMintCandidate: (candidate?: MintCandidate) => void;
  notifyMintRequest: (candidate: MintCandidate, minterAddress?: string) => Promise<void>;
  notifyMintSuccess: (payload: {
    roomId: string;
    candidateId: string;
    tokenId: string;
    txHash: string;
    tokenUri: string;
    chainId?: number;
  }) => Promise<void>;
};

function mergeStroke(strokes: Stroke[], incoming: Stroke) {
  const existingIndex = strokes.findIndex((stroke) => stroke.id === incoming.id);

  if (existingIndex < 0) {
    return [...strokes, incoming];
  }

  const existing = strokes[existingIndex];

  if (!existing) {
    return strokes;
  }

  const seen = new Set(existing.points.map((point) => point.t));
  const merged = {
    ...existing,
    ...incoming,
    points: [...existing.points, ...incoming.points.filter((point) => !seen.has(point.t))].sort(
      (left, right) => left.t - right.t
    )
  };

  return strokes.map((stroke, index) => (index === existingIndex ? merged : stroke));
}

function upsertCandidate(candidates: MintCandidate[], candidate: MintCandidate) {
  const index = candidates.findIndex((entry) => entry.id === candidate.id);

  if (index < 0) {
    return [candidate, ...candidates];
  }

  return candidates.map((entry, currentIndex) => (currentIndex === index ? { ...entry, ...candidate } : entry));
}

function applyEvent(state: RoomStoreState, event: TransportEvent): Partial<RoomStoreState> {
  switch (event.kind) {
    case "transport:ready":
      return {
        clientId: event.payload.clientId,
        connectionState: "connected",
        error: undefined
      };
    case "room:error":
      return {
        connectionState: "error",
        error: event.payload.message
      };
    case "room:sync": {
      const previousTurnId = state.snapshot?.room.gameState.currentTurn?.id;
      const nextTurnId = event.payload.snapshot.room.gameState.currentTurn?.id;
      return {
        roomId: event.payload.snapshot.room.id,
        roomCode: event.payload.snapshot.room.code,
        snapshot: event.payload.snapshot,
        strokes: event.payload.snapshot.strokes,
        lastGuessResult:
          state.snapshot?.room.id === event.payload.snapshot.room.id && previousTurnId === nextTurnId
            ? state.lastGuessResult
            : undefined,
        mintCandidate: state.mintCandidate && event.payload.snapshot.mintCandidates.some((candidate) => candidate.id === state.mintCandidate?.id)
          ? upsertCandidate(event.payload.snapshot.mintCandidates, state.mintCandidate)[0]
          : state.mintCandidate,
        error: undefined
      };
    }
    case "canvas:stroke":
      return {
        strokes: mergeStroke(state.strokes, event.payload.stroke)
      };
    case "canvas:clear":
      return {
        strokes: []
      };
    case "chat:guess":
      return {
        lastGuessResult:
          event.payload.result?.playerId === state.snapshot?.viewer.playerId ? event.payload.result : state.lastGuessResult
      };
    case "nft:mintReady":
      return {
        snapshot: state.snapshot
          ? {
              ...state.snapshot,
              mintCandidates: upsertCandidate(state.snapshot.mintCandidates, event.payload.candidate)
            }
          : state.snapshot,
        mintCandidate:
          state.mintCandidate?.turnId === event.payload.candidate.turnId
            ? {
                ...event.payload.candidate,
                imageDataUrl: state.mintCandidate.imageDataUrl ?? event.payload.candidate.imageDataUrl
              }
            : state.mintCandidate
      };
    case "nft:mintSuccess":
      return {
        snapshot: state.snapshot
          ? {
              ...state.snapshot,
              mintCandidates: state.snapshot.mintCandidates.map((candidate) =>
                candidate.id === event.payload.candidateId
                  ? {
                      ...candidate,
                      tokenId: event.payload.tokenId,
                      txHash: event.payload.txHash,
                      metadataUri: event.payload.tokenUri,
                      chainId: event.payload.chainId
                    }
                  : candidate
              )
            }
          : state.snapshot,
        mintCandidate:
          state.mintCandidate?.id === event.payload.candidateId
            ? {
                ...state.mintCandidate,
                tokenId: event.payload.tokenId,
                txHash: event.payload.txHash,
                metadataUri: event.payload.tokenUri,
                chainId: event.payload.chainId
              }
            : state.mintCandidate
      };
    default:
      return {};
  }
}

export const useRoomStore = create<RoomStoreState>()((set, get) => ({
  connectionState: "idle",
  error: undefined,
  clientId: undefined,
  roomId: undefined,
  roomCode: undefined,
  transportKind: "websocket",
  snapshot: undefined,
  strokes: [],
  brush: {
    color: "#0f172a",
    size: 6,
    tool: "brush"
  },
  lastGuessResult: undefined,
  mintCandidate: undefined,
  transport: undefined,
  connect: async (args) => {
    await get().disconnect();

    const transport = createTransport(args.transportKind);
    transport.subscribe((event) => {
      set((state) => ({
        ...state,
        ...applyEvent(state, event)
      }));
    });

    set({
      connectionState: "connecting",
      error: undefined,
      roomId: args.roomId,
      roomCode: args.roomCode,
      transportKind: args.transportKind,
      transport,
      snapshot: undefined,
      strokes: [],
      mintCandidate: undefined
    });

    await transport.connect({
      playerId: args.player.id,
      roomId: args.roomId
    });

    if (args.intent === "create") {
      transport.send(
        createTransportEvent({
          kind: "room:createRequest",
          roomId: args.roomId,
          source: "client",
          payload: {
            requestedCode: args.roomCode,
            visibility: args.visibility,
            player: args.player,
            settings: args.settings
          }
        })
      );
      return;
    }

    if (args.intent === "matchmake") {
      transport.send(
        createTransportEvent({
          kind: "room:matchmakeRequest",
          roomId: args.roomId,
          source: "client",
          payload: {
            player: args.player,
            settings: args.settings
          }
        })
      );
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "room:joinRequest",
        roomId: args.roomId,
        source: "client",
        payload: {
          player: args.player,
          roomCode: args.roomCode
        }
      })
    );
  },
  disconnect: async () => {
    const transport = get().transport;

    if (transport) {
      await transport.disconnect();
    }

    set({
      connectionState: "idle",
      error: undefined,
      clientId: undefined,
      snapshot: undefined,
      strokes: [],
      transport: undefined,
      lastGuessResult: undefined,
      mintCandidate: undefined
    });
  },
  setBrush: (brush) =>
    set((state) => ({
      brush: {
        ...state.brush,
        ...brush
      }
    })),
  sendGuess: async (playerId, roomId, body) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "chat:guess",
        roomId,
        source: "client",
        payload: {
          message: {
            id: globalThis.crypto?.randomUUID?.() ?? `msg_${Math.random().toString(36).slice(2, 8)}`,
            roomId,
            playerId,
            kind: "guess",
            body,
            createdAt: new Date().toISOString(),
            revealed: true
          }
        }
      })
    );
  },
  sendStroke: async (roomId, stroke) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    set((state) => ({
      strokes: mergeStroke(state.strokes, stroke)
    }));

    transport.send(
      createTransportEvent({
        kind: "canvas:stroke",
        roomId,
        source: "client",
        payload: {
          stroke
        }
      })
    );
  },
  clearCanvas: async (roomId, playerId) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    set({ strokes: [] });
    transport.send(
      createTransportEvent({
        kind: "canvas:clear",
        roomId,
        source: "client",
        payload: {
          clearedBy: playerId,
          at: new Date().toISOString()
        }
      })
    );
  },
  startGame: async (roomId, playerId, settings) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "game:startRequest",
        roomId,
        source: "client",
        payload: {
          requestedBy: playerId,
          settings
        }
      })
    );
  },
  updateWallet: async (roomId, playerId, walletAddress) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "player:updateWallet",
        roomId,
        source: "client",
        payload: {
          playerId,
          walletAddress
        }
      })
    );
  },
  setMintCandidate: (candidate) => set({ mintCandidate: candidate }),
  notifyMintRequest: async (candidate, minterAddress) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "nft:mintRequest",
        roomId: candidate.roomId,
        source: "client",
        payload: {
          candidate,
          minterAddress
        }
      })
    );
  },
  notifyMintSuccess: async (payload) => {
    const transport = get().transport;

    if (!transport) {
      return;
    }

    transport.send(
      createTransportEvent({
        kind: "nft:mintSuccess",
        roomId: payload.roomId,
        source: "client",
        payload
      })
    );
  }
}));
