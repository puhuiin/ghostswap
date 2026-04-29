"use client";

import { Crown, Play, Trophy, UsersRound } from "lucide-react";

import type { GameSettings, Player, Room } from "@decentdraw/shared";

function rankPlayers(players: Player[]) {
  return [...players].sort((left, right) => right.score - left.score);
}

function formatPlayerStatus(status: Player["status"]) {
  switch (status) {
    case "connected":
      return "在线";
    case "reconnecting":
      return "重连中";
    case "disconnected":
      return "离线";
    default:
      return status;
  }
}

export function PlayerPanel(props: {
  room: Room;
  selfPlayerId: string;
  isHost: boolean;
  onStartGame: () => Promise<void>;
  settings: GameSettings;
  onUpdateSettings: (settings: Partial<GameSettings>) => void;
}) {
  const rankedPlayers = rankPlayers(props.room.players);
  const notEnoughPlayers = props.room.players.length < props.settings.minPlayersToStart;

  return (
    <aside className="space-y-4">
      <section className="panel rounded-[2rem] p-5 shadow-panel">
        <div className="flex items-center gap-2 text-sand">
          <UsersRound className="h-5 w-5 text-amber-300" />
          <h3 className="text-xl font-semibold">房间成员与积分</h3>
        </div>

        <div className="mt-4 space-y-3">
          {rankedPlayers.map((player) => (
            <div className="rounded-2xl border border-sand/10 bg-black/20 px-4 py-3" key={player.id}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sand">
                    <span className="font-medium">{player.nickname}</span>
                    {player.isHost ? <Crown className="h-4 w-4 text-amber-300" /> : null}
                  </div>
                  <div className="text-sm text-sand/55">
                    {player.id === props.selfPlayerId ? "你" : "玩家"} | {formatPlayerStatus(player.status)}
                  </div>
                </div>
                <div className="text-lg font-semibold text-sand">{player.score}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel rounded-[2rem] p-5 shadow-panel">
        <div className="mb-4 flex items-center gap-2 text-sand">
          <Trophy className="h-5 w-5 text-amber-300" />
          <h3 className="text-xl font-semibold">房主管理</h3>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="rounded-2xl border border-sand/10 bg-black/20 p-4">
            <div className="mb-2 text-sm uppercase tracking-[0.24em] text-sand/50">回合时长（秒）</div>
            <input
              className="w-full rounded-2xl border border-sand/10 bg-black/20 px-3 py-2 text-sand outline-none"
              disabled={!props.isHost}
              min={30}
              onChange={(event) =>
                props.onUpdateSettings({
                  roundDurationSec: Number(event.target.value)
                })
              }
              type="number"
              value={props.settings.roundDurationSec}
            />
          </label>

          <label className="rounded-2xl border border-sand/10 bg-black/20 p-4">
            <div className="mb-2 text-sm uppercase tracking-[0.24em] text-sand/50">总回合数</div>
            <input
              className="w-full rounded-2xl border border-sand/10 bg-black/20 px-3 py-2 text-sand outline-none"
              disabled={!props.isHost}
              min={1}
              onChange={(event) =>
                props.onUpdateSettings({
                  totalRounds: Number(event.target.value)
                })
              }
              type="number"
              value={props.settings.totalRounds}
            />
          </label>
        </div>

        <button
          className="mt-5 w-full rounded-2xl border border-teal-300/25 bg-teal-300/10 px-4 py-3 text-sm font-medium text-teal-100 transition hover:border-teal-300/45 hover:bg-teal-300/20 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!props.isHost || notEnoughPlayers}
          onClick={() => void props.onStartGame()}
          type="button"
        >
          <span className="inline-flex items-center gap-2">
            <Play className="h-4 w-4" />
            开始对局
          </span>
        </button>
        {!props.isHost ? <p className="mt-3 text-sm text-sand/55">只有房主可以开始游戏并调整参数。</p> : null}
        {props.isHost && notEnoughPlayers ? (
          <p className="mt-3 text-sm text-sand/55">至少需要 {props.settings.minPlayersToStart} 名玩家才能开始。</p>
        ) : null}
      </section>
    </aside>
  );
}
