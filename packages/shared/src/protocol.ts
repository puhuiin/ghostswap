import type { GameSettings, Player, ScoreboardEntry } from "./models";

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  roundDurationSec: 75,
  totalRounds: 6,
  maxPlayers: 6,
  allowPrivateRooms: true,
  allowMatchmaking: true,
  minPlayersToStart: 2
};

export function normalizeRoomCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

export function roomIdFromCode(code: string) {
  return normalizeRoomCode(code).toLowerCase();
}

export function maskWord(word: string) {
  return word
    .split("")
    .map((character) => (character === " " ? "/" : "_"))
    .join(" ");
}

export function normalizeGuess(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildLeaderboard(players: Player[]): ScoreboardEntry[] {
  return [...players]
    .sort((left, right) => right.score - left.score || left.joinedAt.localeCompare(right.joinedAt))
    .map((player, index) => ({
      playerId: player.id,
      score: player.score,
      rank: index + 1,
      delta: 0
    }));
}
