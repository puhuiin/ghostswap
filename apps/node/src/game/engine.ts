import {
  DEFAULT_GAME_SETTINGS,
  buildLeaderboard,
  createTransportEvent,
  maskWord,
  normalizeGuess,
  normalizeRoomCode,
  roomIdFromCode,
  type CanvasClearEvent,
  type CanvasStrokeEvent,
  type ChatGuessEvent,
  type ChatMessage,
  type GameSettings,
  type MintCandidate,
  type NftMintRequestEvent,
  type NftMintSuccessEvent,
  type Player,
  type PlayerReconnectEvent,
  type PlayerWalletEvent,
  type Room,
  type RoomCreateRequestEvent,
  type RoomJoinRequestEvent,
  type RoomMatchmakeRequestEvent,
  type RoomSnapshot,
  type RoomSyncEvent,
  type ScoreUpdateEvent,
  type Stroke,
  type TransportEvent,
  type TransportKind,
  type TurnState
} from "@decentdraw/shared";

import { computeDrawerBonus, computeGuessPoints, isCloseGuess } from "./scoring.js";
import { buildGuessReward, syncGuessReward } from "../integrations/moledao-rewards.js";
import { pickWord } from "./words.js";

type DispatchInstruction =
  | TransportEvent
  | {
      event: TransportEvent;
      roomId?: string;
      targetPlayerIds?: string[];
      excludePlayerIds?: string[];
    };

type SyncTarget = {
  roomId: string;
  playerIds: string[];
};

export type EngineResponse = {
  bind?: {
    roomId: string;
    playerId: string;
  };
  unbind?: boolean;
  dispatches: DispatchInstruction[];
  syncTargets: SyncTarget[];
};

type GuessTracker = {
  lastGuessAt: number;
  lastGuessText: string;
};

type RoomRuntime = {
  room: Room;
  strokes: Stroke[];
  messages: ChatMessage[];
  mintCandidates: MintCandidate[];
  revision: number;
  currentWord?: string;
  usedWords: string[];
  completedTurns: number;
  drawerCursor: number;
  guessTrackers: Map<string, GuessTracker>;
  turnTimer?: ReturnType<typeof setTimeout>;
  revealTimer?: ReturnType<typeof setTimeout>;
  countdownTimer?: ReturnType<typeof setTimeout>;
};

function nowIso() {
  return new Date().toISOString();
}

function systemMessage(roomId: string, body: string): ChatMessage {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `msg_${Math.random().toString(36).slice(2, 8)}`,
    roomId,
    playerId: "system",
    kind: "system",
    body,
    createdAt: nowIso(),
    revealed: true
  };
}

function mergeSettings(settings?: Partial<GameSettings>): GameSettings {
  return {
    ...DEFAULT_GAME_SETTINGS,
    ...settings
  };
}

function activePlayers(room: Room) {
  return room.players.filter((player) => player.status !== "disconnected");
}

function findNextDrawerIndex(room: Room, drawerCursor: number) {
  if (room.players.length === 0) {
    return -1;
  }

  for (let offset = 1; offset <= room.players.length; offset += 1) {
    const index = (drawerCursor + offset) % room.players.length;
    const candidate = room.players[index];

    if (candidate && candidate.status !== "disconnected") {
      return index;
    }
  }

  return -1;
}

function mergeStroke(strokes: Stroke[], incoming: Stroke) {
  const existingIndex = strokes.findIndex((stroke) => stroke.id === incoming.id);

  if (existingIndex < 0) {
    strokes.push(incoming);
    return;
  }

  const existing = strokes[existingIndex];

  if (!existing) {
    return;
  }

  const existingPoints = new Set(existing.points.map((point) => point.t));
  const mergedPoints = [
    ...existing.points,
    ...incoming.points.filter((point) => !existingPoints.has(point.t))
  ].sort((left, right) => left.t - right.t);

  strokes[existingIndex] = {
    ...existing,
    ...incoming,
    points: mergedPoints
  };
}

function createTurn(drawerId: string, word: string, roundDurationSec: number): TurnState {
  const startedAt = nowIso();

  return {
    id: globalThis.crypto?.randomUUID?.() ?? `turn_${Math.random().toString(36).slice(2, 8)}`,
    drawerId,
    wordLength: word.length,
    maskedWord: maskWord(word),
    startedAt,
    endsAt: new Date(Date.now() + roundDurationSec * 1000).toISOString(),
    status: "drawing",
    strokesCommitted: 0,
    guesserIds: [],
    answerVisibleTo: [drawerId]
  };
}

function updatePlayer(room: Room, playerId: string, updater: (player: Player) => Player) {
  room.players = room.players.map((player) => (player.id === playerId ? updater(player) : player));
  room.gameState.leaderboard = buildLeaderboard(room.players);
}

function capMessages(messages: ChatMessage[]) {
  if (messages.length > 80) {
    messages.splice(0, messages.length - 80);
  }
}

function createEmptyResponse(): EngineResponse {
  return {
    dispatches: [],
    syncTargets: []
  };
}

export class GameEngine {
  private readonly rooms = new Map<string, RoomRuntime>();

  public getRoomPlayerIds(roomId: string) {
    return this.rooms.get(roomId)?.room.players.map((player) => player.id) ?? [];
  }

  public getHealth() {
    return {
      rooms: this.rooms.size,
      players: [...this.rooms.values()].reduce((total, runtime) => total + runtime.room.players.length, 0)
    };
  }

  public handleEvent(event: TransportEvent): EngineResponse {
    switch (event.kind) {
      case "room:createRequest":
        return this.handleCreate(event);
      case "room:matchmakeRequest":
        return this.handleMatchmake(event);
      case "room:joinRequest":
        return this.handleJoin(event);
      case "player:reconnect":
        return this.handleReconnect(event);
      case "player:updateWallet":
        return this.handleWalletUpdate(event);
      case "game:startRequest":
        return this.handleStartRequest(event.roomId, event.payload.requestedBy, event.payload.settings);
      case "canvas:stroke":
        return this.handleStroke(event);
      case "canvas:clear":
        return this.handleClear(event);
      case "chat:guess":
        return this.handleGuess(event);
      case "room:leave":
        return this.handleLeave(event.roomId, event.payload.playerId, true);
      case "nft:mintRequest":
        return this.handleMintRequest(event);
      case "nft:mintSuccess":
        return this.handleMintSuccess(event);
      default:
        return createEmptyResponse();
    }
  }

  public disconnectPlayer(roomId: string, playerId: string) {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    updatePlayer(runtime.room, playerId, (player) => ({
      ...player,
      status: "disconnected"
    }));
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  public buildRoomSync(roomId: string, playerId: string, transport: TransportKind): RoomSyncEvent | null {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return null;
    }

    const player = runtime.room.players.find((entry) => entry.id === playerId);

    if (!player) {
      return null;
    }

    const currentTurn = runtime.room.gameState.currentTurn;
    const isDrawer = currentTurn?.drawerId === playerId && runtime.room.gameState.status === "drawing";
    const revealedWord =
      runtime.room.gameState.status === "revealing" || runtime.room.gameState.status === "finished"
        ? runtime.currentWord
        : undefined;
    const answer = isDrawer ? runtime.currentWord : revealedWord;

    const snapshot: RoomSnapshot = {
      room: runtime.room,
      strokes: runtime.strokes,
      messages: runtime.messages,
      mintCandidates: runtime.mintCandidates,
      viewer: {
        playerId,
        canDraw: isDrawer,
        canGuess: Boolean(
          currentTurn &&
            currentTurn.drawerId !== playerId &&
            runtime.room.gameState.status === "drawing" &&
            !currentTurn.guesserIds.includes(playerId)
        ),
        answer,
        walletAddress: player.walletAddress,
        transport,
        reconnectRoomId: roomId
      },
      revision: runtime.revision,
      lastEventAt: runtime.room.updatedAt,
      revealedWord
    };

    return createTransportEvent<RoomSyncEvent>({
      kind: "room:sync",
      roomId,
      source: "server",
      payload: {
        snapshot
      }
    });
  }

  private handleCreate(event: RoomCreateRequestEvent): EngineResponse {
    const response = createEmptyResponse();
    const requestedCode = normalizeRoomCode(event.payload.requestedCode ?? event.roomId);
    const roomId = roomIdFromCode(requestedCode);

    if (this.rooms.has(roomId)) {
      return this.errorResponse(roomId, event.payload.player.id, "room_exists", "房间已存在。");
    }

    const createdAt = nowIso();
    const settings = mergeSettings(event.payload.settings);
    const hostPlayer: Player = {
      ...event.payload.player,
      isHost: true,
      score: 0,
      status: "connected",
      joinedAt: event.payload.player.joinedAt || createdAt
    };

    const room: Room = {
      id: roomId,
      code: requestedCode,
      visibility: event.payload.visibility,
      hostId: hostPlayer.id,
      players: [hostPlayer],
      createdAt,
      updatedAt: createdAt,
      maxPlayers: settings.maxPlayers,
      gameState: {
        status: "lobby",
        round: 0,
        totalRounds: settings.totalRounds,
        currentDrawerId: null,
        currentTurn: null,
        leaderboard: buildLeaderboard([hostPlayer]),
        settings
      }
    };

    this.rooms.set(roomId, {
      room,
      strokes: [],
      messages: [systemMessage(roomId, `${hostPlayer.nickname} 创建了房间 ${requestedCode}。`)],
      mintCandidates: [],
      revision: 1,
      currentWord: undefined,
      usedWords: [],
      completedTurns: 0,
      drawerCursor: -1,
      guessTrackers: new Map<string, GuessTracker>()
    });

    response.bind = { roomId, playerId: hostPlayer.id };
    response.dispatches.push(
      createTransportEvent({
        kind: "room:create",
        roomId,
        source: "server",
        payload: {
          room,
          player: hostPlayer
        }
      })
    );
    response.syncTargets.push({ roomId, playerIds: [hostPlayer.id] });

    return response;
  }

  private handleMatchmake(event: RoomMatchmakeRequestEvent): EngineResponse {
    const settings = mergeSettings(event.payload.settings);
    const openRoom = [...this.rooms.values()].find((runtime) => {
      const room = runtime.room;
      return (
        room.visibility === "matchmaking" &&
        room.players.length < room.maxPlayers &&
        (room.gameState.status === "lobby" || room.gameState.status === "countdown")
      );
    });

    if (!openRoom) {
      return this.handleCreate(
        createTransportEvent({
          kind: "room:createRequest",
          roomId: `matchmake_${Math.random().toString(36).slice(2, 8)}`,
          source: "client",
          payload: {
            requestedCode: `M${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
            visibility: "matchmaking",
            player: event.payload.player,
            settings
          }
        }) as RoomCreateRequestEvent
      );
    }

    return this.handleJoin(
      createTransportEvent({
        kind: "room:joinRequest",
        roomId: openRoom.room.id,
        source: "client",
        payload: {
          player: event.payload.player,
          roomCode: openRoom.room.code
        }
      }) as RoomJoinRequestEvent
    );
  }

  private handleJoin(event: RoomJoinRequestEvent): EngineResponse {
    const response = createEmptyResponse();
    const roomId = event.payload.roomCode ? roomIdFromCode(event.payload.roomCode) : event.roomId;
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return this.errorResponse(roomId, event.payload.player.id, "room_missing", "房间不存在。");
    }

    const existingPlayer = runtime.room.players.find((player) => player.id === event.payload.player.id);

    if (!existingPlayer && runtime.room.players.length >= runtime.room.maxPlayers) {
      return this.errorResponse(roomId, event.payload.player.id, "room_full", "房间已满。");
    }

    if (existingPlayer) {
      updatePlayer(runtime.room, existingPlayer.id, (player) => ({
        ...player,
        nickname: event.payload.player.nickname,
        status: "connected",
        walletAddress: event.payload.player.walletAddress ?? player.walletAddress
      }));
    } else {
      runtime.room.players.push({
        ...event.payload.player,
        score: 0,
        isHost: false,
        status: "connected",
        joinedAt: event.payload.player.joinedAt || nowIso()
      });
      runtime.room.gameState.leaderboard = buildLeaderboard(runtime.room.players);
      runtime.messages.push(systemMessage(roomId, `${event.payload.player.nickname} 加入了房间。`));
      capMessages(runtime.messages);
    }

    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    response.bind = { roomId, playerId: event.payload.player.id };
    response.dispatches.push(
      createTransportEvent({
        kind: "room:join",
        roomId,
        source: "server",
        payload: {
          player: event.payload.player
        }
      })
    );
    response.syncTargets.push({
      roomId,
      playerIds: runtime.room.players.map((player) => player.id)
    });

    if (
      runtime.room.visibility === "matchmaking" &&
      runtime.room.gameState.status === "lobby" &&
      activePlayers(runtime.room).length >= runtime.room.gameState.settings.minPlayersToStart
    ) {
      const countdownResponse = this.beginCountdown(roomId);
      response.dispatches.push(...countdownResponse.dispatches);
      response.syncTargets.push(...countdownResponse.syncTargets);
    }

    return response;
  }

  private handleReconnect(event: PlayerReconnectEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime) {
      return this.errorResponse(event.roomId, event.payload.playerId, "room_missing", "重连失败，房间不存在。");
    }

    const player = runtime.room.players.find((entry) => entry.id === event.payload.playerId);

    if (!player) {
      return this.errorResponse(event.roomId, event.payload.playerId, "player_missing", "重连失败，房间里没有这个玩家。");
    }

    updatePlayer(runtime.room, player.id, (current) => ({
      ...current,
      nickname: event.payload.nickname ?? current.nickname,
      status: "connected"
    }));
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      bind: {
        roomId: event.roomId,
        playerId: event.payload.playerId
      },
      dispatches: [],
      syncTargets: [
        {
          roomId: event.roomId,
          playerIds: runtime.room.players.map((entry) => entry.id)
        }
      ]
    };
  }

  private handleWalletUpdate(event: PlayerWalletEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    updatePlayer(runtime.room, event.payload.playerId, (player) => ({
      ...player,
      walletAddress: event.payload.walletAddress
    }));
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [],
      syncTargets: [
        {
          roomId: event.roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private handleStartRequest(roomId: string, requestedBy: string, settings?: Partial<GameSettings>): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    if (runtime.room.hostId !== requestedBy) {
      return this.errorResponse(roomId, requestedBy, "not_host", "只有房主可以开始游戏。");
    }

    runtime.room.gameState.settings = mergeSettings({
      ...runtime.room.gameState.settings,
      ...settings
    });
    runtime.room.maxPlayers = runtime.room.gameState.settings.maxPlayers;
    runtime.room.gameState.totalRounds = runtime.room.gameState.settings.totalRounds;

    if (activePlayers(runtime.room).length < runtime.room.gameState.settings.minPlayersToStart) {
      return this.errorResponse(roomId, requestedBy, "not_enough_players", "至少需要 2 名玩家才能开始。");
    }

    return this.beginCountdown(roomId);
  }

  private beginCountdown(roomId: string): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    this.clearRoomTimers(runtime);
    runtime.room.gameState.status = "countdown";
    runtime.room.gameState.currentTurn = null;
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;
    runtime.messages.push(systemMessage(roomId, "游戏将在 3 秒后开始..."));
    capMessages(runtime.messages);

    runtime.countdownTimer = setTimeout(() => {
      this.startNextTurn(roomId);
    }, 3000);

    return {
      dispatches: [
        createTransportEvent({
          kind: "game:start",
          roomId,
          source: "server",
          payload: {
            gameState: runtime.room.gameState
          }
        })
      ],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private startNextTurn(roomId: string): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    this.clearRoomTimers(runtime);

    if (runtime.completedTurns >= runtime.room.gameState.totalRounds) {
      return this.finishGame(roomId);
    }

    const nextDrawerIndex = findNextDrawerIndex(runtime.room, runtime.drawerCursor);

    if (nextDrawerIndex < 0) {
      return this.finishGame(roomId);
    }

    const drawer = runtime.room.players[nextDrawerIndex];

    if (!drawer) {
      return createEmptyResponse();
    }

    const word = pickWord(runtime.usedWords);
    const turn = createTurn(drawer.id, word, runtime.room.gameState.settings.roundDurationSec);

    runtime.drawerCursor = nextDrawerIndex;
    runtime.currentWord = word;
    runtime.usedWords.push(word);
    runtime.strokes = [];
    runtime.guessTrackers.clear();
    runtime.room.gameState.status = "drawing";
    runtime.room.gameState.round = runtime.completedTurns + 1;
    runtime.room.gameState.currentDrawerId = drawer.id;
    runtime.room.gameState.currentTurn = turn;
    runtime.room.gameState.startedAt = runtime.room.gameState.startedAt ?? nowIso();
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    runtime.turnTimer = setTimeout(() => {
      this.endTurn(roomId);
    }, runtime.room.gameState.settings.roundDurationSec * 1000);

    return {
      dispatches: [
        createTransportEvent({
          kind: "game:nextTurn",
          roomId,
          source: "server",
          payload: {
            round: runtime.room.gameState.round,
            turn,
            gameState: runtime.room.gameState
          }
        })
      ],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private endTurn(roomId: string): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime || runtime.room.gameState.status !== "drawing" || !runtime.room.gameState.currentTurn) {
      return createEmptyResponse();
    }

    this.clearRoomTimers(runtime);

    const currentTurn = runtime.room.gameState.currentTurn;
    const word = runtime.currentWord ?? "";
    const correctGuessCount = currentTurn.guesserIds.length;
    const drawerBonus = computeDrawerBonus(correctGuessCount);

    if (drawerBonus > 0) {
      updatePlayer(runtime.room, currentTurn.drawerId, (player) => ({
        ...player,
        score: player.score + drawerBonus
      }));
    }

    const mintCandidate: MintCandidate = {
      id: globalThis.crypto?.randomUUID?.() ?? `mint_${Math.random().toString(36).slice(2, 8)}`,
      roomId,
      turnId: currentTurn.id,
      drawerId: currentTurn.drawerId,
      word,
      isWordRevealed: false,
      createdAt: nowIso()
    };

    runtime.mintCandidates = [mintCandidate, ...runtime.mintCandidates].slice(0, 12);
    runtime.room.gameState.status = "revealing";
    runtime.room.gameState.currentTurn = {
      ...currentTurn,
      status: "revealing",
      maskedWord: word,
      answerVisibleTo: runtime.room.players.map((player) => player.id)
    };
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;
    runtime.completedTurns += 1;
    runtime.messages.push(systemMessage(roomId, `本回合结束，答案是“${word}”。`));
    capMessages(runtime.messages);

    runtime.revealTimer = setTimeout(() => {
      const hasMoreTurns = runtime.completedTurns < runtime.room.gameState.totalRounds;
      if (hasMoreTurns) {
        this.startNextTurn(roomId);
      } else {
        this.finishGame(roomId);
      }
    }, 4000);

    const scoreEvent: ScoreUpdateEvent = createTransportEvent({
      kind: "score:update",
      roomId,
      source: "server",
      payload: {
        scores: runtime.room.gameState.leaderboard,
        gameState: runtime.room.gameState
      }
    });

    return {
      dispatches: [
        scoreEvent,
        createTransportEvent({
          kind: "nft:mintReady",
          roomId,
          source: "server",
          payload: {
            candidate: mintCandidate
          }
        })
      ],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private finishGame(roomId: string): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    this.clearRoomTimers(runtime);
    runtime.room.gameState.status = "finished";
    runtime.room.gameState.completedAt = nowIso();
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;
    runtime.messages.push(systemMessage(roomId, "对局结束，可以把最喜欢的画作铸造成 NFT。"));
    capMessages(runtime.messages);

    return {
      dispatches: [],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private handleStroke(event: CanvasStrokeEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime || runtime.room.gameState.status !== "drawing" || !runtime.room.gameState.currentTurn) {
      return createEmptyResponse();
    }

    if (runtime.room.gameState.currentTurn.drawerId !== event.payload.stroke.playerId) {
      return createEmptyResponse();
    }

    mergeStroke(runtime.strokes, event.payload.stroke);

    if (event.payload.stroke.isFinal && runtime.room.gameState.currentTurn) {
      runtime.room.gameState.currentTurn.strokesCommitted += 1;
    }

    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [
        createTransportEvent({
          kind: "canvas:stroke",
          roomId: event.roomId,
          source: "server",
          payload: event.payload
        })
      ],
      syncTargets: []
    };
  }

  private handleClear(event: CanvasClearEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime || runtime.room.gameState.currentTurn?.drawerId !== event.payload.clearedBy) {
      return createEmptyResponse();
    }

    runtime.strokes = [];
    if (runtime.room.gameState.currentTurn) {
      runtime.room.gameState.currentTurn.strokesCommitted = 0;
    }
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [
        createTransportEvent({
          kind: "canvas:clear",
          roomId: event.roomId,
          source: "server",
          payload: {
            clearedBy: event.payload.clearedBy,
            at: nowIso()
          }
        })
      ],
      syncTargets: []
    };
  }

  private handleGuess(event: ChatGuessEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime || runtime.room.gameState.status !== "drawing" || !runtime.room.gameState.currentTurn || !runtime.currentWord) {
      return createEmptyResponse();
    }

    const currentTurn = runtime.room.gameState.currentTurn;
    const playerId = event.payload.message.playerId;

    if (currentTurn.drawerId === playerId) {
      return createEmptyResponse();
    }

    if (currentTurn.guesserIds.includes(playerId)) {
      return this.targetSystemGuess(event.roomId, playerId, "你已经猜对了。", "repeat");
    }

    const guessText = event.payload.message.body.trim();
    const normalized = normalizeGuess(guessText);
    const tracker = runtime.guessTrackers.get(playerId);
    const now = Date.now();

    if (tracker && now - tracker.lastGuessAt < 900) {
      return this.targetSystemGuess(event.roomId, playerId, "你猜得太快了，稍微慢一点。", "rate_limited");
    }

    if (tracker && tracker.lastGuessText === normalized) {
      return this.targetSystemGuess(event.roomId, playerId, "换个词再试试。", "repeat");
    }

    runtime.guessTrackers.set(playerId, {
      lastGuessAt: now,
      lastGuessText: normalized
    });

    const createdAt = nowIso();

    if (normalized === normalizeGuess(runtime.currentWord)) {
      const awardedPoints = computeGuessPoints({
        startedAt: currentTurn.startedAt,
        endsAt: currentTurn.endsAt,
        guessedAt: createdAt,
        correctGuessOrder: currentTurn.guesserIds.length
      });
      const reward = buildGuessReward({
        playerId,
        awardedPoints
      });

      currentTurn.guesserIds = [...currentTurn.guesserIds, playerId];
      updatePlayer(runtime.room, playerId, (player) => ({
        ...player,
        score: player.score + awardedPoints
      }));

      const player = runtime.room.players.find((entry) => entry.id === playerId);
      const celebrationBody =
        reward.cuberAwarded > 0
          ? `${player?.nickname ?? "有玩家"} 猜对了，获得 ${awardedPoints} 积分、${reward.xpAwarded} XP，并爆出 ${reward.cuberAwarded} 个 CUBER！`
          : `${player?.nickname ?? "有玩家"} 猜对了，获得 ${awardedPoints} 积分和 ${reward.xpAwarded} XP。`;
      const message: ChatMessage = {
        id: globalThis.crypto?.randomUUID?.() ?? `msg_${Math.random().toString(36).slice(2, 8)}`,
        roomId: event.roomId,
        playerId,
        kind: "celebration",
        body: celebrationBody,
        createdAt,
        revealed: true
      };

      runtime.messages.push(message);
      capMessages(runtime.messages);
      runtime.room.updatedAt = createdAt;
      runtime.revision += 1;

      const response: EngineResponse = {
        dispatches: [
          createTransportEvent({
            kind: "chat:guess",
            roomId: event.roomId,
            source: "server",
            payload: {
              message,
              result: {
                messageId: message.id,
                playerId,
                normalizedGuess: normalized,
                isCorrect: true,
                hint: "none",
                awardedPoints,
                platformReward: reward
              }
            }
          }),
          createTransportEvent({
            kind: "score:update",
            roomId: event.roomId,
            source: "server",
            payload: {
              scores: runtime.room.gameState.leaderboard,
              gameState: runtime.room.gameState
            }
          })
        ],
        syncTargets: [
          {
            roomId: event.roomId,
            playerIds: runtime.room.players.map((entry) => entry.id)
          }
        ]
      };

      if (player) {
        void syncGuessReward({
          reward,
          awardedPoints,
          roomId: event.roomId,
          roomCode: runtime.room.code,
          turnId: currentTurn.id,
          player
        });
      }

      if (currentTurn.guesserIds.length >= Math.max(1, activePlayers(runtime.room).length - 1)) {
        const endTurnResponse = this.endTurn(event.roomId);
        response.dispatches.push(...endTurnResponse.dispatches);
        response.syncTargets.push(...endTurnResponse.syncTargets);
      }

      return response;
    }

    const message: ChatMessage = {
      id: globalThis.crypto?.randomUUID?.() ?? `msg_${Math.random().toString(36).slice(2, 8)}`,
      roomId: event.roomId,
      playerId,
      kind: "guess",
      body: guessText,
      createdAt,
      revealed: true
    };

    runtime.messages.push(message);
    capMessages(runtime.messages);
    runtime.room.updatedAt = createdAt;
    runtime.revision += 1;

    return {
      dispatches: [
        createTransportEvent({
          kind: "chat:guess",
          roomId: event.roomId,
          source: "server",
          payload: {
            message,
            result: {
              messageId: message.id,
              playerId,
              normalizedGuess: normalized,
              isCorrect: false,
              hint: isCloseGuess(guessText, runtime.currentWord) ? "close" : "none",
              awardedPoints: 0
            }
          }
        })
      ],
      syncTargets: []
    };
  }

  private targetSystemGuess(
    roomId: string,
    playerId: string,
    body: string,
    hint: "repeat" | "rate_limited"
  ): EngineResponse {
    const message: ChatMessage = {
      id: globalThis.crypto?.randomUUID?.() ?? `msg_${Math.random().toString(36).slice(2, 8)}`,
      roomId,
      playerId: "system",
      kind: "system",
      body,
      createdAt: nowIso(),
      revealed: true
    };

    return {
      dispatches: [
        {
          targetPlayerIds: [playerId],
          event: createTransportEvent({
            kind: "chat:guess",
            roomId,
            source: "server",
            payload: {
              message,
              result: {
                messageId: message.id,
                playerId,
                normalizedGuess: normalizeGuess(body),
                isCorrect: false,
                hint,
                awardedPoints: 0
              }
            }
          })
        }
      ],
      syncTargets: []
    };
  }

  private handleLeave(roomId: string, playerId: string, explicitLeave: boolean): EngineResponse {
    const runtime = this.rooms.get(roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    const leavingPlayer = runtime.room.players.find((player) => player.id === playerId);

    if (!leavingPlayer) {
      return createEmptyResponse();
    }

    if (explicitLeave) {
      runtime.room.players = runtime.room.players.filter((player) => player.id !== playerId);
      runtime.messages.push(systemMessage(roomId, `${leavingPlayer.nickname} 离开了房间。`));
      capMessages(runtime.messages);
    }

    if (runtime.room.players.length === 0) {
      this.clearRoomTimers(runtime);
      this.rooms.delete(roomId);
      return {
        unbind: true,
        dispatches: [],
        syncTargets: []
      };
    }

    if (runtime.room.hostId === playerId) {
      runtime.room.hostId = runtime.room.players[0]!.id;
      runtime.room.players = runtime.room.players.map((player, index) => ({
        ...player,
        isHost: index === 0
      }));
    }

    runtime.room.gameState.leaderboard = buildLeaderboard(runtime.room.players);
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    const response: EngineResponse = {
      unbind: explicitLeave,
      dispatches: [
        createTransportEvent({
          kind: "room:leave",
          roomId,
          source: "server",
          payload: {
            playerId
          }
        })
      ],
      syncTargets: [
        {
          roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };

    if (
      runtime.room.gameState.currentTurn?.drawerId === playerId ||
      activePlayers(runtime.room).length < runtime.room.gameState.settings.minPlayersToStart
    ) {
      this.clearRoomTimers(runtime);
      runtime.room.gameState.status = "lobby";
      runtime.room.gameState.currentDrawerId = null;
      runtime.room.gameState.currentTurn = null;
      runtime.strokes = [];
      response.syncTargets.push({
        roomId,
        playerIds: runtime.room.players.map((player) => player.id)
      });
    }

    return response;
  }

  private handleMintRequest(event: NftMintRequestEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    const existingIndex = runtime.mintCandidates.findIndex((candidate) => candidate.id === event.payload.candidate.id);
    if (existingIndex >= 0) {
      runtime.mintCandidates[existingIndex] = {
        ...runtime.mintCandidates[existingIndex],
        ...event.payload.candidate,
        minterAddress: event.payload.minterAddress
      };
    } else {
      runtime.mintCandidates.unshift({
        ...event.payload.candidate,
        minterAddress: event.payload.minterAddress
      });
    }

    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [],
      syncTargets: [
        {
          roomId: event.roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private handleMintSuccess(event: NftMintSuccessEvent): EngineResponse {
    const runtime = this.rooms.get(event.roomId);

    if (!runtime) {
      return createEmptyResponse();
    }

    runtime.mintCandidates = runtime.mintCandidates.map((candidate) =>
      candidate.id === event.payload.candidateId
        ? {
            ...candidate,
            tokenId: event.payload.tokenId,
            txHash: event.payload.txHash,
            metadataUri: event.payload.tokenUri,
            chainId: event.payload.chainId
          }
        : candidate
    );
    runtime.room.updatedAt = nowIso();
    runtime.revision += 1;

    return {
      dispatches: [
        createTransportEvent({
          kind: "nft:mintSuccess",
          roomId: event.roomId,
          source: "server",
          payload: event.payload
        })
      ],
      syncTargets: [
        {
          roomId: event.roomId,
          playerIds: runtime.room.players.map((player) => player.id)
        }
      ]
    };
  }

  private errorResponse(roomId: string, playerId: string, code: string, message: string): EngineResponse {
    return {
      dispatches: [
        {
          targetPlayerIds: [playerId],
          event: createTransportEvent({
            kind: "room:error",
            roomId,
            source: "server",
            payload: {
              code,
              message,
              recoverable: true
            }
          })
        }
      ],
      syncTargets: [],
      bind: undefined,
      unbind: undefined
    };
  }

  private clearRoomTimers(runtime: RoomRuntime) {
    if (runtime.countdownTimer) {
      clearTimeout(runtime.countdownTimer);
      runtime.countdownTimer = undefined;
    }

    if (runtime.turnTimer) {
      clearTimeout(runtime.turnTimer);
      runtime.turnTimer = undefined;
    }

    if (runtime.revealTimer) {
      clearTimeout(runtime.revealTimer);
      runtime.revealTimer = undefined;
    }
  }
}
