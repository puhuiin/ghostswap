"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Send } from "lucide-react";

import type { ChatMessage, GuessResult } from "@decentdraw/shared";

export function ChatPanel(props: {
  messages: ChatMessage[];
  canGuess: boolean;
  isDrawer: boolean;
  lastGuessResult?: GuessResult;
  onGuess: (body: string) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const helperText = useMemo(() => {
    if (!props.lastGuessResult) {
      return props.isDrawer ? "本回合只有其他玩家可以猜词。" : "输入你的猜测并按回车发送。";
    }

    if (props.lastGuessResult.isCorrect) {
      const reward = props.lastGuessResult.platformReward;
      if (reward) {
        return reward.cuberAwarded > 0
          ? `答对了，获得 ${props.lastGuessResult.awardedPoints} 积分、${reward.xpAwarded} XP，并掉落 ${reward.cuberAwarded} 个 CUBER。`
          : `答对了，获得 ${props.lastGuessResult.awardedPoints} 积分和 ${reward.xpAwarded} XP。`;
      }

      return "答对了，成功拿到速度分。";
    }

    if (props.lastGuessResult.hint === "close") {
      return "已经很接近了，再试一次。";
    }

    if (props.lastGuessResult.hint === "repeat") {
      return "换个词再猜。";
    }

    if (props.lastGuessResult.hint === "rate_limited") {
      return "你发得太快了，稍微慢一点。";
    }

    return "继续猜，机会还在。";
  }, [props.isDrawer, props.lastGuessResult]);

  return (
    <section className="panel rounded-[2rem] p-5 shadow-panel">
      <div className="mb-4 flex items-center gap-2 text-sand">
        <MessageCircle className="h-5 w-5 text-amber-300" />
        <h3 className="text-xl font-semibold">猜词聊天 / 系统播报</h3>
      </div>

      <div className="mb-4 h-[320px] space-y-3 overflow-y-auto rounded-3xl border border-sand/10 bg-black/20 p-4">
        {props.messages.length === 0 ? (
          <div className="text-sm text-sand/60">还没有消息，第一条猜词会显示在这里。</div>
        ) : null}

        {props.messages.map((message) => (
          <div
            className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
              message.kind === "celebration"
                ? "border border-amber-300/20 bg-amber-300/10 text-amber-50"
                : message.kind === "system"
                  ? "border border-sand/10 bg-sand/5 text-sand/70"
                  : "border border-sand/10 bg-black/30 text-sand"
            }`}
            key={message.id}
          >
            {message.body}
          </div>
        ))}
      </div>

      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!value.trim()) {
            return;
          }

          void props.onGuess(value.trim());
          setValue("");
        }}
      >
        <div className="flex gap-3">
          <input
            className="w-full rounded-2xl border border-sand/10 bg-black/20 px-4 py-3 text-sand outline-none transition focus:border-teal-300/50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!props.canGuess}
            onChange={(event) => setValue(event.target.value)}
            placeholder={props.isDrawer ? "作画者不能猜词" : "输入你的猜测"}
            value={value}
          />
          <button
            className="rounded-2xl border border-teal-300/25 bg-teal-300/10 px-5 text-sm font-medium text-teal-100 transition hover:border-teal-300/45 hover:bg-teal-300/20 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!props.canGuess}
            type="submit"
          >
            <span className="inline-flex items-center gap-2">
              <Send className="h-4 w-4" />
              发送
            </span>
          </button>
        </div>
        <div className="text-sm text-sand/62">{helperText}</div>
      </form>
    </section>
  );
}
