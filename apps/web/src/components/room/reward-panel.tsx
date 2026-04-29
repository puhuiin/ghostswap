"use client";

import { Coins, ExternalLink, Sparkles, Wallet } from "lucide-react";

import type { GuessResult } from "@decentdraw/shared";

function formatDropRate(rate?: number) {
  if (typeof rate !== "number") {
    return "极低";
  }

  const percent = rate * 100;
  return percent < 1 ? `${percent.toFixed(2)}%` : `${percent.toFixed(1)}%`;
}

function shortenAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function RewardPanel(props: {
  guessResult?: GuessResult;
  walletAddress?: string;
  platformUrl: string;
}) {
  const reward = props.guessResult?.isCorrect ? props.guessResult.platformReward : undefined;

  return (
    <section className="panel rounded-[2rem] p-5 shadow-panel">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">MoleDAO 奖励</div>
          <h3 className="mt-2 text-xl font-semibold text-sand">答对可获得 XP，并有极小概率掉落 CUBER</h3>
        </div>
        <a
          className="rounded-2xl border border-teal-300/25 bg-teal-300/10 px-4 py-3 text-sm font-medium text-teal-100 transition hover:border-teal-300/45 hover:bg-teal-300/20"
          href={props.platformUrl}
          rel="noreferrer"
          target="_blank"
        >
          <span className="inline-flex items-center gap-2">
            <ExternalLink className="h-4 w-4" />
            打开实习平台
          </span>
        </a>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl border border-sand/10 bg-black/20 p-4">
          {reward ? (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-4 py-2 text-sm text-amber-100">
                <Sparkles className="h-4 w-4" />
                本次奖励已生成
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.24em] text-sand/45">游戏积分</div>
                  <div className="mt-2 text-2xl font-semibold text-sand">+{props.guessResult?.awardedPoints ?? 0}</div>
                </div>
                <div className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.24em] text-sand/45">XP</div>
                  <div className="mt-2 text-2xl font-semibold text-sand">+{reward.xpAwarded}</div>
                </div>
                <div className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.24em] text-sand/45">CUBER</div>
                  <div className="mt-2 text-2xl font-semibold text-sand">{reward.cuberAwarded}</div>
                </div>
              </div>
              <p className="text-sm leading-6 text-sand/72">
                {reward.provider === "moledao-api"
                  ? "奖励会尝试同步到 MoleDAO 平台。"
                  : "当前处于 demo/mock 奖励模式，便于黑客松现场演示。"}
                {reward.cuberAwarded > 0
                  ? ` 恭喜你爆出了 ${reward.cuberAwarded} 个 CUBER。`
                  : ` 当前 CUBER 掉落概率为 ${formatDropRate(reward.dropRate)}。`}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-sand/10 bg-sand/5 px-4 py-2 text-sm text-sand/72">
                <Coins className="h-4 w-4 text-amber-300" />
                奖励规则
              </div>
              <p className="text-sm leading-7 text-sand/72">
                猜对后会先获得游戏积分，再根据积分换算出 MoleDAO XP。与此同时，系统还会进行一次极低概率的 CUBER 掉落判定，适合在现场 demo 时做惊喜反馈。
              </p>
              <p className="text-sm leading-7 text-sand/62">
                你最近一次猜词如果还没答对，这里会在答对后立刻显示奖励结果。
              </p>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-sand/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/45">
            <Wallet className="h-4 w-4" />
            钱包状态
          </div>
          <div className="rounded-2xl border border-sand/10 bg-sand/5 px-4 py-3 text-sm leading-6 text-sand/72">
            {props.walletAddress
              ? `已连接 ${shortenAddress(props.walletAddress)}，更适合把奖励、NFT 和平台身份关联起来。`
              : "未连接钱包也可以完整体验 demo，奖励会按昵称和玩家 ID 记录；若要更像真实平台流程，建议连接钱包。"}
          </div>
        </div>
      </div>
    </section>
  );
}
