import { z } from "zod";

export const isoDateTimeSchema = z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
  message: "Expected an ISO-8601 datetime string"
});

export const roomVisibilitySchema = z.enum(["private", "matchmaking", "public"]);
export const connectionStatusSchema = z.enum(["connected", "reconnecting", "disconnected"]);
export const gamePhaseSchema = z.enum(["lobby", "countdown", "drawing", "revealing", "finished"]);
export const turnStatusSchema = z.enum(["pending", "drawing", "revealing", "completed"]);
export const strokeToolSchema = z.enum(["brush", "eraser"]);
export const chatMessageKindSchema = z.enum(["guess", "system", "celebration"]);
export const guessHintSchema = z.enum(["none", "close", "repeat", "rate_limited"]);
export const transportKindSchema = z.enum(["mock", "websocket", "libp2p", "nim-relay"]);
export const mintProviderSchema = z.enum(["mock", "pinata"]);
export const rewardProviderSchema = z.enum(["mock", "moledao-api"]);

export const playerSchema = z.object({
  id: z.string().min(1),
  nickname: z.string().min(1).max(24),
  score: z.number().int().min(0),
  isHost: z.boolean().default(false),
  walletAddress: z.string().min(1).optional(),
  avatarHue: z.number().min(0).max(360).optional(),
  status: connectionStatusSchema.default("connected"),
  joinedAt: isoDateTimeSchema
});

export const scoreboardEntrySchema = z.object({
  playerId: z.string().min(1),
  score: z.number().int().min(0),
  rank: z.number().int().min(1),
  delta: z.number().int().default(0)
});

export const gameSettingsSchema = z.object({
  roundDurationSec: z.number().int().min(15).max(600),
  totalRounds: z.number().int().min(1).max(20),
  maxPlayers: z.number().int().min(2).max(12),
  allowPrivateRooms: z.boolean(),
  allowMatchmaking: z.boolean(),
  minPlayersToStart: z.number().int().min(2).max(12).default(2)
});

export const turnStateSchema = z.object({
  id: z.string().min(1),
  drawerId: z.string().min(1),
  wordLength: z.number().int().min(1),
  maskedWord: z.string().min(1),
  startedAt: isoDateTimeSchema,
  endsAt: isoDateTimeSchema,
  status: turnStatusSchema,
  strokesCommitted: z.number().int().min(0),
  guesserIds: z.array(z.string().min(1)).default([]),
  answerVisibleTo: z.array(z.string().min(1)).default([])
});

export const gameStateSchema = z.object({
  status: gamePhaseSchema,
  round: z.number().int().min(0),
  totalRounds: z.number().int().min(1),
  currentDrawerId: z.string().min(1).nullable(),
  currentTurn: turnStateSchema.nullable(),
  leaderboard: z.array(scoreboardEntrySchema),
  settings: gameSettingsSchema,
  startedAt: isoDateTimeSchema.optional(),
  completedAt: isoDateTimeSchema.optional()
});

export const roomSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(4).max(12),
  visibility: roomVisibilitySchema,
  hostId: z.string().min(1),
  players: z.array(playerSchema).min(1),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  maxPlayers: z.number().int().min(2).max(12),
  gameState: gameStateSchema
});

export const strokePointSchema = z.object({
  x: z.number(),
  y: z.number(),
  pressure: z.number().min(0).max(1).optional(),
  t: z.number().int().min(0)
});

export const strokeSchema = z.object({
  id: z.string().min(1),
  playerId: z.string().min(1),
  tool: strokeToolSchema,
  color: z.string().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/),
  size: z.number().min(1).max(48),
  points: z.array(strokePointSchema).min(1),
  createdAt: isoDateTimeSchema,
  isFinal: z.boolean().default(true)
});

export const chatMessageSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  playerId: z.string().min(1),
  kind: chatMessageKindSchema,
  body: z.string().min(1).max(160),
  createdAt: isoDateTimeSchema,
  revealed: z.boolean().default(false)
});

export const platformRewardSchema = z.object({
  playerId: z.string().min(1),
  reason: z.literal("guess_correct"),
  xpAwarded: z.number().int().min(0),
  cuberAwarded: z.number().int().min(0).default(0),
  dropRate: z.number().min(0).max(1),
  roll: z.number().min(0).max(1),
  provider: rewardProviderSchema,
  grantedAt: isoDateTimeSchema
});

export const guessResultSchema = z.object({
  messageId: z.string().min(1),
  playerId: z.string().min(1),
  normalizedGuess: z.string().min(1).max(160),
  isCorrect: z.boolean(),
  hint: guessHintSchema,
  awardedPoints: z.number().int().min(0),
  platformReward: platformRewardSchema.optional()
});

export const mintCandidateSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  turnId: z.string().min(1),
  drawerId: z.string().min(1),
  imageDataUrl: z.string().min(1).optional(),
  word: z.string().min(1),
  isWordRevealed: z.boolean(),
  createdAt: isoDateTimeSchema,
  metadataUri: z.string().url().optional(),
  chainId: z.number().int().positive().optional(),
  tokenId: z.string().min(1).optional(),
  txHash: z.string().min(1).optional(),
  minterAddress: z.string().min(1).optional(),
  provider: mintProviderSchema.optional()
});

export const viewerStateSchema = z.object({
  playerId: z.string().min(1),
  canDraw: z.boolean(),
  canGuess: z.boolean(),
  answer: z.string().optional(),
  walletAddress: z.string().min(1).optional(),
  transport: transportKindSchema,
  reconnectRoomId: z.string().min(1).optional()
});

export const roomSnapshotSchema = z.object({
  room: roomSchema,
  strokes: z.array(strokeSchema),
  messages: z.array(chatMessageSchema),
  mintCandidates: z.array(mintCandidateSchema).default([]),
  viewer: viewerStateSchema,
  revision: z.number().int().min(0),
  lastEventAt: isoDateTimeSchema,
  revealedWord: z.string().optional(),
  lastGuessResult: guessResultSchema.optional()
});

export type RoomVisibility = z.infer<typeof roomVisibilitySchema>;
export type ConnectionStatus = z.infer<typeof connectionStatusSchema>;
export type GamePhase = z.infer<typeof gamePhaseSchema>;
export type TurnStatus = z.infer<typeof turnStatusSchema>;
export type StrokeTool = z.infer<typeof strokeToolSchema>;
export type ChatMessageKind = z.infer<typeof chatMessageKindSchema>;
export type GuessHint = z.infer<typeof guessHintSchema>;
export type TransportKind = z.infer<typeof transportKindSchema>;
export type MintProvider = z.infer<typeof mintProviderSchema>;
export type RewardProvider = z.infer<typeof rewardProviderSchema>;
export type Player = z.infer<typeof playerSchema>;
export type ScoreboardEntry = z.infer<typeof scoreboardEntrySchema>;
export type GameSettings = z.infer<typeof gameSettingsSchema>;
export type TurnState = z.infer<typeof turnStateSchema>;
export type GameState = z.infer<typeof gameStateSchema>;
export type Room = z.infer<typeof roomSchema>;
export type StrokePoint = z.infer<typeof strokePointSchema>;
export type Stroke = z.infer<typeof strokeSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type PlatformReward = z.infer<typeof platformRewardSchema>;
export type GuessResult = z.infer<typeof guessResultSchema>;
export type MintCandidate = z.infer<typeof mintCandidateSchema>;
export type ViewerState = z.infer<typeof viewerStateSchema>;
export type RoomSnapshot = z.infer<typeof roomSnapshotSchema>;
