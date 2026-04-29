"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Sparkles } from "lucide-react";

import { type GameSettings, type RoomVisibility, type TransportKind } from "@decentdraw/shared";

import { BoardStage } from "@/components/room/board-stage";
import { ChatPanel } from "@/components/room/chat-panel";
import { MintPanel } from "@/components/room/mint-panel";
import { PlayerPanel } from "@/components/room/player-panel";
import { RewardPanel } from "@/components/room/reward-panel";
import { renderStrokesToDataUrl } from "@/lib/canvas/render";
import { appEnv } from "@/lib/env";
import { uploadArtwork } from "@/lib/upload-artwork";
import { connectWallet, mintSketchToken } from "@/lib/web3/wallet";
import { useRoomStore } from "@/store/room-store";
import { useSessionStore } from "@/store/session-store";

const visibilityLabelMap: Record<RoomVisibility, string> = {
  private: "私密房间",
  matchmaking: "自动匹配",
  public: "公开房间"
};

const transportLabelMap: Record<TransportKind, string> = {
  mock: "Mock 模式",
  websocket: "WebSocket 中继",
  libp2p: "NodeRelay + libp2p Gossip",
  "nim-relay": "Nim Relay Bridge"
};

export function RoomScene(props: {
  roomId: string;
  roomCode?: string;
  visibility: RoomVisibility;
  intent: "create" | "join" | "matchmake";
  transport: TransportKind;
}) {
  const router = useRouter();
  const hydrated = useSessionStore((state) => state.hydrated);
  const player = useSessionStore((state) => state.player);
  const defaultSettings = useSessionStore((state) => state.defaultSettings);
  const setWalletAddress = useSessionStore((state) => state.setWalletAddress);
  const rememberRoom = useSessionStore((state) => state.rememberRoom);

  const connectionState = useRoomStore((state) => state.connectionState);
  const error = useRoomStore((state) => state.error);
  const snapshot = useRoomStore((state) => state.snapshot);
  const strokes = useRoomStore((state) => state.strokes);
  const brush = useRoomStore((state) => state.brush);
  const lastGuessResult = useRoomStore((state) => state.lastGuessResult);
  const mintCandidate = useRoomStore((state) => state.mintCandidate);
  const connect = useRoomStore((state) => state.connect);
  const disconnect = useRoomStore((state) => state.disconnect);
  const setBrush = useRoomStore((state) => state.setBrush);
  const sendGuess = useRoomStore((state) => state.sendGuess);
  const sendStroke = useRoomStore((state) => state.sendStroke);
  const clearCanvas = useRoomStore((state) => state.clearCanvas);
  const startGame = useRoomStore((state) => state.startGame);
  const updateWallet = useRoomStore((state) => state.updateWallet);
  const setMintCandidate = useRoomStore((state) => state.setMintCandidate);
  const notifyMintRequest = useRoomStore((state) => state.notifyMintRequest);
  const notifyMintSuccess = useRoomStore((state) => state.notifyMintSuccess);

  const [draftSettings, setDraftSettings] = useState<GameSettings>(defaultSettings);
  const [revealWord, setRevealWord] = useState(false);
  const [minting, setMinting] = useState<"idle" | "uploading" | "minting" | "success" | "error">("idle");
  const [mintError, setMintError] = useState<string | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());
  const connectKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const connectKey = `${props.roomId}:${props.intent}:${props.transport}:${player.id}`;

    if (connectKeyRef.current === connectKey) {
      return;
    }

    connectKeyRef.current = connectKey;

    void connect({
      roomId: props.roomId,
      roomCode: props.roomCode,
      visibility: props.visibility,
      intent: props.intent,
      player,
      settings: defaultSettings,
      transportKind: props.transport
    });

    return () => {
      connectKeyRef.current = null;
      void disconnect();
    };
  }, [connect, defaultSettings, disconnect, hydrated, player, props.intent, props.roomCode, props.roomId, props.transport, props.visibility]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!snapshot) {
      return;
    }

    rememberRoom(snapshot.room.id, snapshot.room.code);
    setDraftSettings(snapshot.room.gameState.settings);

    if (snapshot.room.id !== props.roomId) {
      const params = new URLSearchParams({
        intent: "join",
        visibility: snapshot.room.visibility,
        transport: props.transport,
        code: snapshot.room.code
      });
      router.replace(`/room/${snapshot.room.id}?${params.toString()}`);
    }
  }, [props.roomId, props.transport, rememberRoom, router, snapshot]);

  useEffect(() => {
    const currentTurn = snapshot?.room.gameState.currentTurn;
    const serverCandidate = currentTurn
      ? snapshot?.mintCandidates.find((candidate) => candidate.turnId === currentTurn.id)
      : snapshot?.mintCandidates[0];

    if (!snapshot?.revealedWord || !serverCandidate || !currentTurn) {
      return;
    }

    if (mintCandidate?.turnId === serverCandidate.turnId && mintCandidate.imageDataUrl) {
      return;
    }

    let cancelled = false;

    void renderStrokesToDataUrl(strokes, {
      width: 960,
      height: 640,
      background: "#f8f4ea"
    }).then((imageDataUrl) => {
      if (cancelled) {
        return;
      }

      setMintCandidate({
        ...serverCandidate,
        imageDataUrl,
        word: snapshot.revealedWord ?? serverCandidate.word
      });
    });

    return () => {
      cancelled = true;
    };
  }, [mintCandidate?.imageDataUrl, mintCandidate?.turnId, setMintCandidate, snapshot, strokes]);

  const room = snapshot?.room;
  const currentTurn = room?.gameState.currentTurn;
  const currentDrawer = room?.players.find((entry) => entry.id === room.gameState.currentDrawerId);
  const remainingSeconds = currentTurn
    ? Math.max(0, Math.ceil((Date.parse(currentTurn.endsAt) - now) / 1000))
    : 0;
  const isHost = room?.hostId === player.id;
  const canRevealWord = mintCandidate?.drawerId === player.id;

  const connectInjectedWallet = async () => {
    try {
      setMintError(undefined);
      const walletAddress = await connectWallet();
      setWalletAddress(walletAddress);

      if (room) {
        await updateWallet(room.id, player.id, walletAddress);
      }
    } catch (walletError) {
      setMintError(walletError instanceof Error ? walletError.message : "连接钱包失败，请稍后重试。");
    }
  };

  const handleMint = async () => {
    if (!mintCandidate) {
      return;
    }

    try {
      setMintError(undefined);
      setMinting("uploading");

      const candidate = {
        ...mintCandidate,
        isWordRevealed: canRevealWord ? revealWord : false
      };

      await notifyMintRequest(candidate, player.walletAddress);
      const upload = await uploadArtwork(candidate, canRevealWord && revealWord);
      setMinting("minting");
      const mint = await mintSketchToken(upload.tokenUri);

      await notifyMintSuccess({
        roomId: candidate.roomId,
        candidateId: candidate.id,
        tokenId: mint.tokenId,
        txHash: mint.txHash,
        tokenUri: upload.tokenUri,
        chainId: mint.chainId
      });

      setMintCandidate({
        ...candidate,
        metadataUri: upload.tokenUri,
        tokenId: mint.tokenId,
        txHash: mint.txHash,
        chainId: mint.chainId,
        minterAddress: player.walletAddress,
        provider: upload.provider
      });
      setMinting("success");
    } catch (currentMintError) {
      setMinting("error");
      setMintError(currentMintError instanceof Error ? currentMintError.message : "铸造失败，请稍后重试。");
    }
  };

  if (!hydrated || connectionState === "connecting" || !snapshot || !room) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-6 py-16">
        <div className="panel rounded-3xl px-8 py-6 text-sm text-sand/70">
          {error ? `连接房间时出现问题：${error}` : "正在连接房间..."}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-8 lg:px-10">
      <section className="mb-6 flex flex-col gap-4 rounded-[2rem] border border-sand/10 bg-black/20 p-5 shadow-panel md:flex-row md:items-center md:justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-4 py-2 text-xs uppercase tracking-[0.28em] text-amber-100">
            <Sparkles className="h-4 w-4" />
            MoleDAO 联动实时房间
          </div>
          <div>
            <h1 className="text-3xl font-semibold text-sand md:text-4xl">
              房间 {room.code} · {visibilityLabelMap[room.visibility]}
            </h1>
            <p className="mt-2 text-sm leading-6 text-sand/70">
              {currentDrawer ? `${currentDrawer.nickname} 正在作画，其他玩家正在抢答。` : "等待下一回合开始。"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3 text-sm text-sand transition hover:border-sand/30 hover:bg-sand/10"
            onClick={() => void navigator.clipboard.writeText(room.code)}
            type="button"
          >
            <span className="inline-flex items-center gap-2">
              <Copy className="h-4 w-4" />
              复制房间码
            </span>
          </button>
          <a
            className="rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm font-medium text-amber-100 transition hover:border-amber-300/45 hover:bg-amber-300/20"
            href={appEnv.moledaoPlatformUrl}
            rel="noreferrer"
            target="_blank"
          >
            <span className="inline-flex items-center gap-2">
              <ExternalLink className="h-4 w-4" />
              MoleDAO 平台
            </span>
          </a>
          <Link
            className="rounded-2xl border border-teal-300/25 bg-teal-300/10 px-4 py-3 text-sm font-medium text-teal-100 transition hover:border-teal-300/45 hover:bg-teal-300/20"
            href="/"
          >
            返回大厅
          </Link>
        </div>
      </section>

      <section className="mb-6 grid gap-4 md:grid-cols-4">
        <div className="panel rounded-[1.5rem] p-4 shadow-panel">
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">回合</div>
          <div className="mt-2 text-2xl font-semibold text-sand">
            {room.gameState.round} / {room.gameState.totalRounds}
          </div>
        </div>
        <div className="panel rounded-[1.5rem] p-4 shadow-panel">
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">作画者</div>
          <div className="mt-2 text-2xl font-semibold text-sand">{currentDrawer?.nickname ?? "待定"}</div>
        </div>
        <div className="panel rounded-[1.5rem] p-4 shadow-panel">
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">倒计时</div>
          <div className="mt-2 text-2xl font-semibold text-sand">{remainingSeconds}s</div>
        </div>
        <div className="panel rounded-[1.5rem] p-4 shadow-panel">
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">传输层</div>
          <div className="mt-2 text-lg font-semibold text-sand">{transportLabelMap[snapshot.viewer.transport]}</div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <BoardStage
            brush={brush}
            isDrawer={snapshot.viewer.canDraw}
            maskedWord={snapshot.viewer.answer ?? currentTurn?.maskedWord ?? "待 揭 晓"}
            onBrushChange={setBrush}
            onClear={() => clearCanvas(room.id, player.id)}
            onStroke={(stroke) =>
              sendStroke(room.id, {
                ...stroke,
                playerId: player.id
              })
            }
            remainingSeconds={remainingSeconds}
            strokes={strokes}
          />

          <RewardPanel
            guessResult={lastGuessResult}
            platformUrl={appEnv.moledaoPlatformUrl}
            walletAddress={snapshot.viewer.walletAddress ?? player.walletAddress}
          />

          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <ChatPanel
              canGuess={snapshot.viewer.canGuess}
              isDrawer={snapshot.viewer.canDraw}
              lastGuessResult={lastGuessResult}
              messages={snapshot.messages}
              onGuess={(body) => sendGuess(player.id, room.id, body)}
            />
            <MintPanel
              canRevealWord={canRevealWord}
              candidate={mintCandidate}
              mintError={mintError}
              minting={minting}
              onConnectWallet={connectInjectedWallet}
              onMint={handleMint}
              onToggleRevealWord={setRevealWord}
              revealWord={revealWord}
              walletAddress={player.walletAddress}
            />
          </div>
        </div>

        <PlayerPanel
          isHost={Boolean(isHost)}
          onStartGame={() => startGame(room.id, player.id, draftSettings)}
          onUpdateSettings={(settings) =>
            setDraftSettings((current) => ({
              ...current,
              ...settings
            }))
          }
          room={room}
          selfPlayerId={player.id}
          settings={draftSettings}
        />
      </section>
    </main>
  );
}
