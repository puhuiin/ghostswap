import { z } from "zod";

import {
  chatMessageSchema,
  gameSettingsSchema,
  gameStateSchema,
  guessResultSchema,
  isoDateTimeSchema,
  mintCandidateSchema,
  playerSchema,
  roomSchema,
  roomSnapshotSchema,
  roomVisibilitySchema,
  scoreboardEntrySchema,
  strokeSchema,
  transportKindSchema,
  turnStateSchema
} from "./models";

const eventBaseSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  sentAt: isoDateTimeSchema,
  source: z.enum(["client", "server", "relay"]).default("client")
});

export const roomCreateRequestEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:createRequest"),
  payload: z.object({
    requestedCode: z.string().min(4).max(12).optional(),
    visibility: roomVisibilitySchema,
    player: playerSchema,
    settings: gameSettingsSchema.partial().optional()
  })
});

export const roomMatchmakeRequestEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:matchmakeRequest"),
  payload: z.object({
    player: playerSchema,
    settings: gameSettingsSchema.partial().optional()
  })
});

export const roomJoinRequestEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:joinRequest"),
  payload: z.object({
    player: playerSchema,
    roomCode: z.string().min(4).max(12).optional()
  })
});

export const roomSyncEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:sync"),
  payload: z.object({
    snapshot: roomSnapshotSchema
  })
});

export const roomErrorEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:error"),
  payload: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    recoverable: z.boolean().default(true)
  })
});

export const playerReconnectEventSchema = eventBaseSchema.extend({
  kind: z.literal("player:reconnect"),
  payload: z.object({
    playerId: z.string().min(1),
    nickname: z.string().min(1).max(24).optional()
  })
});

export const playerWalletEventSchema = eventBaseSchema.extend({
  kind: z.literal("player:updateWallet"),
  payload: z.object({
    playerId: z.string().min(1),
    walletAddress: z.string().min(1)
  })
});

export const gameStartRequestEventSchema = eventBaseSchema.extend({
  kind: z.literal("game:startRequest"),
  payload: z.object({
    requestedBy: z.string().min(1),
    settings: gameSettingsSchema.partial().optional()
  })
});

export const roomCreateEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:create"),
  payload: z.object({
    room: roomSchema,
    player: playerSchema,
    snapshot: roomSnapshotSchema.optional()
  })
});

export const roomJoinEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:join"),
  payload: z.object({
    player: playerSchema,
    snapshot: roomSnapshotSchema.optional()
  })
});

export const roomLeaveEventSchema = eventBaseSchema.extend({
  kind: z.literal("room:leave"),
  payload: z.object({
    playerId: z.string().min(1)
  })
});

export const gameStartEventSchema = eventBaseSchema.extend({
  kind: z.literal("game:start"),
  payload: z.object({
    gameState: gameStateSchema,
    snapshot: roomSnapshotSchema.optional()
  })
});

export const gameNextTurnEventSchema = eventBaseSchema.extend({
  kind: z.literal("game:nextTurn"),
  payload: z.object({
    round: z.number().int().min(1),
    turn: turnStateSchema,
    gameState: gameStateSchema,
    snapshot: roomSnapshotSchema.optional()
  })
});

export const canvasStrokeEventSchema = eventBaseSchema.extend({
  kind: z.literal("canvas:stroke"),
  payload: z.object({
    stroke: strokeSchema
  })
});

export const canvasClearEventSchema = eventBaseSchema.extend({
  kind: z.literal("canvas:clear"),
  payload: z.object({
    clearedBy: z.string().min(1),
    at: isoDateTimeSchema
  })
});

export const chatGuessEventSchema = eventBaseSchema.extend({
  kind: z.literal("chat:guess"),
  payload: z.object({
    message: chatMessageSchema,
    result: guessResultSchema.optional(),
    snapshot: roomSnapshotSchema.optional()
  })
});

export const scoreUpdateEventSchema = eventBaseSchema.extend({
  kind: z.literal("score:update"),
  payload: z.object({
    scores: z.array(scoreboardEntrySchema),
    gameState: gameStateSchema.optional(),
    snapshot: roomSnapshotSchema.optional()
  })
});

export const nftMintReadyEventSchema = eventBaseSchema.extend({
  kind: z.literal("nft:mintReady"),
  payload: z.object({
    candidate: mintCandidateSchema
  })
});

export const nftMintRequestEventSchema = eventBaseSchema.extend({
  kind: z.literal("nft:mintRequest"),
  payload: z.object({
    candidate: mintCandidateSchema,
    minterAddress: z.string().min(1).optional()
  })
});

export const nftMintSuccessEventSchema = eventBaseSchema.extend({
  kind: z.literal("nft:mintSuccess"),
  payload: z.object({
    candidateId: z.string().min(1),
    tokenId: z.string().min(1),
    txHash: z.string().min(1),
    tokenUri: z.string().url(),
    chainId: z.number().int().positive().optional()
  })
});

export const transportReadyEventSchema = eventBaseSchema.extend({
  kind: z.literal("transport:ready"),
  payload: z.object({
    clientId: z.string().min(1),
    transport: transportKindSchema
  })
});

export const transportEventSchema = z.discriminatedUnion("kind", [
  roomCreateRequestEventSchema,
  roomMatchmakeRequestEventSchema,
  roomJoinRequestEventSchema,
  roomSyncEventSchema,
  roomErrorEventSchema,
  playerReconnectEventSchema,
  playerWalletEventSchema,
  gameStartRequestEventSchema,
  roomCreateEventSchema,
  roomJoinEventSchema,
  roomLeaveEventSchema,
  gameStartEventSchema,
  gameNextTurnEventSchema,
  canvasStrokeEventSchema,
  canvasClearEventSchema,
  chatGuessEventSchema,
  scoreUpdateEventSchema,
  nftMintReadyEventSchema,
  nftMintRequestEventSchema,
  nftMintSuccessEventSchema,
  transportReadyEventSchema
]);

export type RoomCreateRequestEvent = z.infer<typeof roomCreateRequestEventSchema>;
export type RoomMatchmakeRequestEvent = z.infer<typeof roomMatchmakeRequestEventSchema>;
export type RoomJoinRequestEvent = z.infer<typeof roomJoinRequestEventSchema>;
export type RoomSyncEvent = z.infer<typeof roomSyncEventSchema>;
export type RoomErrorEvent = z.infer<typeof roomErrorEventSchema>;
export type PlayerReconnectEvent = z.infer<typeof playerReconnectEventSchema>;
export type PlayerWalletEvent = z.infer<typeof playerWalletEventSchema>;
export type GameStartRequestEvent = z.infer<typeof gameStartRequestEventSchema>;
export type RoomCreateEvent = z.infer<typeof roomCreateEventSchema>;
export type RoomJoinEvent = z.infer<typeof roomJoinEventSchema>;
export type RoomLeaveEvent = z.infer<typeof roomLeaveEventSchema>;
export type GameStartEvent = z.infer<typeof gameStartEventSchema>;
export type GameNextTurnEvent = z.infer<typeof gameNextTurnEventSchema>;
export type CanvasStrokeEvent = z.infer<typeof canvasStrokeEventSchema>;
export type CanvasClearEvent = z.infer<typeof canvasClearEventSchema>;
export type ChatGuessEvent = z.infer<typeof chatGuessEventSchema>;
export type ScoreUpdateEvent = z.infer<typeof scoreUpdateEventSchema>;
export type NftMintReadyEvent = z.infer<typeof nftMintReadyEventSchema>;
export type NftMintRequestEvent = z.infer<typeof nftMintRequestEventSchema>;
export type NftMintSuccessEvent = z.infer<typeof nftMintSuccessEventSchema>;
export type TransportReadyEvent = z.infer<typeof transportReadyEventSchema>;
export type TransportEvent = z.infer<typeof transportEventSchema>;
export type TransportEventKind = TransportEvent["kind"];

export function parseTransportEvent(value: unknown): TransportEvent {
  return transportEventSchema.parse(value);
}

export function safeParseTransportEvent(value: unknown) {
  return transportEventSchema.safeParse(value);
}

function createEventId() {
  return globalThis.crypto?.randomUUID?.() ?? `evt_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTransportEvent<TEvent extends TransportEvent>(
  event: Omit<TEvent, "id" | "sentAt">
): TEvent {
  return transportEventSchema.parse({
    ...event,
    id: createEventId(),
    sentAt: new Date().toISOString()
  }) as TEvent;
}
