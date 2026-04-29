"use client";

import { LoaderCircle, Wallet } from "lucide-react";

import type { MintCandidate } from "@decentdraw/shared";

export function MintPanel(props: {
  candidate?: MintCandidate;
  walletAddress?: string;
  canRevealWord: boolean;
  revealWord: boolean;
  minting: "idle" | "uploading" | "minting" | "success" | "error";
  mintError?: string;
  onConnectWallet: () => Promise<void>;
  onToggleRevealWord: (value: boolean) => void;
  onMint: () => Promise<void>;
}) {
  return (
    <section className="panel rounded-[2rem] p-5 shadow-panel">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">铸造画作</div>
          <h3 className="mt-2 text-xl font-semibold text-sand">把本回合作品变成 NFT</h3>
        </div>
        <button
          className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3 text-sm text-sand transition hover:border-sand/30 hover:bg-sand/10"
          onClick={() => void props.onConnectWallet()}
          type="button"
        >
          <span className="inline-flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            {props.walletAddress ? `${props.walletAddress.slice(0, 6)}...${props.walletAddress.slice(-4)}` : "连接钱包"}
          </span>
        </button>
      </div>

      <div className="rounded-3xl border border-sand/10 bg-black/20 p-4">
        {props.candidate?.imageDataUrl ? (
          <img alt="待铸造画作预览" className="h-48 w-full rounded-3xl object-cover" src={props.candidate.imageDataUrl} />
        ) : (
          <div className="flex h-48 items-center justify-center rounded-3xl border border-dashed border-sand/10 text-sm text-sand/60">
            完成一个回合后会自动生成画作快照。
          </div>
        )}

        <div className="mt-4 space-y-3 text-sm text-sand/72">
          <div>房间：{props.candidate?.roomId ?? "等待中"}</div>
          <div>回合：{props.candidate?.turnId ?? "等待中"}</div>
          <div>答案写入元数据：{props.canRevealWord ? (props.revealWord ? "已包含" : "隐藏") : "隐藏"}</div>
        </div>

        {props.canRevealWord ? (
          <label className="mt-4 flex items-center gap-3 text-sm text-sand/72">
            <input
              checked={props.revealWord}
              onChange={(event) => props.onToggleRevealWord(event.target.checked)}
              type="checkbox"
            />
            把本回合答案写入元数据
          </label>
        ) : null}

        <button
          className="mt-5 w-full rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm font-medium text-amber-100 transition hover:border-amber-300/45 hover:bg-amber-300/20 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!props.candidate || props.minting === "uploading" || props.minting === "minting"}
          onClick={() => void props.onMint()}
          type="button"
        >
          {props.minting === "uploading" || props.minting === "minting" ? (
            <span className="inline-flex items-center gap-2">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {props.minting === "uploading" ? "上传元数据中..." : "等待链上确认..."}
            </span>
          ) : props.minting === "success" ? (
            "铸造成功"
          ) : (
            "铸造这幅作品"
          )}
        </button>

        {props.mintError ? <div className="mt-3 text-sm text-rose-300">{props.mintError}</div> : null}
      </div>
    </section>
  );
}
