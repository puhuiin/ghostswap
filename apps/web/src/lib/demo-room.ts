import type {
  GameState,
  Player,
  Room,
  RoomVisibility,
  ScoreboardEntry,
  TurnState
} from "@decentdraw/shared";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DEMO_WORD = "COMET";

function hashToHue(seed: string) {
  return seed.split("").reduce((total, char) => total + char.charCodeAt(0), 0) % 360;
}

function isoAfterSeconds(seconds: number) {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

export function normalizeRoomCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

export function roomIdFromCode(code: string) {
  return normalizeRoomCode(code).toLowerCase();
}

export function generateRoomCode(mode: "private" | "matchmaking" = "private") {
  const prefix = mode === "matchmaking" ? "M" : "";
  const size = mode === "matchmaking" ? 5 : 6;
  const suffix = Array.from({ length: size }, () => {
    const index = Math.floor(Math.random() * ALPHABET.length);
    return ALPHABET[index];
  }).join("");
  return `${prefix}${suffix}`;
}

export function formatRoomVisibility(visibility: RoomVisibility) {
  if (visibility === "matchmaking") {
    return "Match Room";
  }

  if (visibility === "public") {
    return "Public Room";
  }

  return "Private Room";
}

function buildPlayer(id: string, nickname: string, score: number, isHost = false): Player {
  return {
    id,
    nickname,
    score,
    isHost,
    avatarHue: hashToHue(id),
    status: "connected",
    joinedAt: new Date().toISOString()
  };
}

function buildLeaderboard(players: Player[]): ScoreboardEntry[] {
  return [...players]
    .sort((left, right) => right.score - left.score)
    .map((player, index) => ({
      playerId: player.id,
      score: player.score,
      rank: index + 1,
      delta: 0
    }));
}

function buildTurn(drawerId: string): TurnState {
  return {
    id: "turn_demo_1",
    drawerId,
    wordLength: DEMO_WORD.length,
    maskedWord: "C _ _ _ _",
    startedAt: new Date().toISOString(),
    endsAt: isoAfterSeconds(82),
    status: "drawing",
    strokesCommitted: 0,
    guesserIds: [],
    answerVisibleTo: [drawerId]
  };
}

function buildGameState(players: Player[]): GameState {
  const fallbackDrawer = players[0]?.id ?? "pending_drawer";
  const drawerId = players[1]?.id ?? fallbackDrawer;

  return {
    status: "drawing",
    round: 1,
    totalRounds: 5,
    currentDrawerId: drawerId,
    currentTurn: buildTurn(drawerId),
    leaderboard: buildLeaderboard(players),
    settings: {
      roundDurationSec: 90,
      totalRounds: 5,
      maxPlayers: 6,
      allowMatchmaking: true,
      allowPrivateRooms: true,
      minPlayersToStart: 2
    }
  };
}

export function buildDemoRoom(input: {
  roomId: string;
  roomCode: string;
  visibility: RoomVisibility;
  self: Player;
}): Room {
  const players = [
    { ...input.self, isHost: true, score: 16 },
    buildPlayer("bot_pixel-fox", "Pixel Fox", 9),
    buildPlayer("bot_chain-owl", "Chain Owl", 5)
  ];
  const now = new Date().toISOString();

  return {
    id: input.roomId,
    code: normalizeRoomCode(input.roomCode) || generateRoomCode(),
    visibility: input.visibility,
    hostId: input.self.id,
    players,
    createdAt: now,
    updatedAt: now,
    maxPlayers: 6,
    gameState: buildGameState(players)
  };
}
