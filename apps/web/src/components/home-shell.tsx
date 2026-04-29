"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, DoorOpen, ExternalLink, RadioTower, Rocket, Timer } from "lucide-react";

import { normalizeRoomCode, roomIdFromCode, type TransportKind } from "@decentdraw/shared";

import { appEnv } from "@/lib/env";
import { useSessionStore } from "@/store/session-store";

function ActionButton(props: {
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      className="panel group rounded-3xl p-6 text-left shadow-panel transition duration-300 hover:-translate-y-1 hover:border-amber-300/40"
      onClick={props.onClick}
      type="button"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-sand">{props.title}</h3>
        <ArrowRight className="h-5 w-5 text-sand/45 transition group-hover:text-sand/90" />
      </div>
      <p className="mt-3 text-sm leading-6 text-sand/72">{props.description}</p>
    </button>
  );
}

export function HomeShell() {
  const router = useRouter();
  const hydrated = useSessionStore((state) => state.hydrated);
  const player = useSessionStore((state) => state.player);
  const preferredTransport = useSessionStore((state) => state.preferredTransport);
  const defaultSettings = useSessionStore((state) => state.defaultSettings);
  const setNickname = useSessionStore((state) => state.setNickname);
  const setPreferredTransport = useSessionStore((state) => state.setPreferredTransport);
  const updateDefaultSettings = useSessionStore((state) => state.updateDefaultSettings);
  const [joinCode, setJoinCode] = useState("");

  const goToRoom = (args: {
    roomId: string;
    roomCode?: string;
    intent: "create" | "join" | "matchmake";
    visibility: "private" | "matchmaking";
  }) => {
    const params = new URLSearchParams({
      intent: args.intent,
      visibility: args.visibility,
      transport: preferredTransport
    });

    if (args.roomCode) {
      params.set("code", args.roomCode);
    }

    router.push(`/room/${args.roomId}?${params.toString()}`);
  };

  if (!hydrated) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-6 py-16">
        <div className="panel animate-pulse rounded-3xl px-8 py-6 text-sm text-sand/70">
          正在恢复你的玩家资料...
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-10 lg:px-10">
      <section className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-sand/10 bg-sand/5 px-4 py-2 text-xs uppercase tracking-[0.28em] text-sand/70">
            中文界面 + 实时联机 + MoleDAO 奖励
          </div>
          <div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-tight text-sand md:text-6xl">
              面向黑客松演示的 Web3 画画猜
              <span className="text-amber-300"> 把实时画板、XP / CUBER 奖励和 NFT 铸造放进同一个房间。 </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-sand/72 md:text-lg">
              这个版本已经跑通中文大厅、房间创建/加入、回合制作画、猜词判定、积分结算、
              MoleDAO 平台奖励联动，以及测试网或 mock 模式下的 NFT mint。
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <ActionButton
              title="创建房间"
              description="建立一个私密房间，带上你当前设置好的回合参数直接开玩。"
              onClick={() => {
                const code = Math.random().toString(36).slice(2, 8).toUpperCase();
                goToRoom({
                  roomId: roomIdFromCode(code),
                  roomCode: code,
                  intent: "create",
                  visibility: "private"
                });
              }}
            />
            <ActionButton
              title="加入房间"
              description="使用当前浏览器里的玩家身份与昵称，快速重连或加入朋友的房间。"
              onClick={() => {
                const normalized = normalizeRoomCode(joinCode);
                if (normalized.length >= 4) {
                  goToRoom({
                    roomId: roomIdFromCode(normalized),
                    roomCode: normalized,
                    intent: "join",
                    visibility: "private"
                  });
                }
              }}
            />
            <ActionButton
              title="自动匹配"
              description="进入公开匹配池，凑够至少两名玩家后自动开始第一回合。"
              onClick={() =>
                goToRoom({
                  roomId: "matchmaking",
                  intent: "matchmake",
                  visibility: "matchmaking"
                })
              }
            />
          </div>
        </div>

        <div className="panel rounded-[2rem] p-6 shadow-panel">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <div className="text-sm uppercase tracking-[0.28em] text-sand/45">玩家设置</div>
              <h2 className="mt-2 text-2xl font-semibold text-sand">准备你的现场演示身份</h2>
            </div>
            <div className="rounded-2xl border border-sand/10 bg-sand/5 px-3 py-2 text-sm text-sand/70">
              {player.id.slice(-6)}
            </div>
          </div>

          <div className="space-y-5">
            <label className="block">
              <div className="mb-2 text-sm text-sand/70">昵称</div>
              <input
                className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 text-sand outline-none transition focus:border-amber-300/50"
                maxLength={24}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="输入你的玩家昵称"
                value={player.nickname}
              />
            </label>

            <label className="block">
              <div className="mb-2 text-sm text-sand/70">房间码加入</div>
              <input
                className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 uppercase tracking-[0.24em] text-sand outline-none transition focus:border-teal-300/50"
                onChange={(event) => setJoinCode(normalizeRoomCode(event.target.value))}
                placeholder="例如 DEMO42"
                value={joinCode}
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block rounded-3xl border border-sand/10 bg-black/20 p-4">
                <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/50">
                  <Timer className="h-4 w-4" />
                  回合时长（秒）
                </div>
                <input
                  className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 text-sand outline-none transition focus:border-amber-300/50"
                  min={30}
                  onChange={(event) =>
                    updateDefaultSettings({
                      roundDurationSec: Number(event.target.value)
                    })
                  }
                  type="number"
                  value={defaultSettings.roundDurationSec}
                />
              </label>

              <label className="block rounded-3xl border border-sand/10 bg-black/20 p-4">
                <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/50">
                  <DoorOpen className="h-4 w-4" />
                  总回合数
                </div>
                <input
                  className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 text-sand outline-none transition focus:border-amber-300/50"
                  min={1}
                  onChange={(event) =>
                    updateDefaultSettings({
                      totalRounds: Number(event.target.value)
                    })
                  }
                  type="number"
                  value={defaultSettings.totalRounds}
                />
              </label>
            </div>

            <label className="block rounded-3xl border border-sand/10 bg-black/20 p-4">
              <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/50">
                <RadioTower className="h-4 w-4" />
                传输模式
              </div>
              <select
                className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 text-sand outline-none"
                onChange={(event) => setPreferredTransport(event.target.value as TransportKind)}
                value={preferredTransport}
              >
                <option value="websocket">WebSocket 中继</option>
                <option value="libp2p">NodeRelay + libp2p Gossip</option>
                <option value="nim-relay">Nim Relay Bridge</option>
              </select>
            </label>

            <div className="rounded-3xl border border-sand/10 bg-black/20 p-5">
              <div className="flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/50">
                <Rocket className="h-4 w-4" />
                黑客松演示就绪
              </div>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-sand/72">
                <li>房间、实时笔画同步、猜词判定和积分榜都已经由服务端权威驱动。</li>
                <li>答对会发放游戏积分与 MoleDAO XP，并有极小概率额外掉落 CUBER。</li>
                <li>画作快照支持本地 mock 上传，也可以在配置后切到 Pinata 与测试网 mint。</li>
              </ul>

              <a
                className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-teal-300/25 bg-teal-300/10 px-4 py-3 text-sm font-medium text-teal-100 transition hover:border-teal-300/45 hover:bg-teal-300/20"
                href={appEnv.moledaoPlatformUrl}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink className="h-4 w-4" />
                打开 MoleDAO Web3 实习平台
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
