import { type PlatformReward, type Player } from "@decentdraw/shared";

import { serverConfig } from "../config.js";

type RewardSyncInput = {
  reward: PlatformReward;
  awardedPoints: number;
  roomId: string;
  roomCode: string;
  turnId: string;
  player: Player;
};

export function buildGuessReward(args: {
  playerId: string;
  awardedPoints: number;
}): PlatformReward {
  const roll = Math.random();
  const cuberAwarded = roll < serverConfig.moledaoCuberDropRate ? 1 : 0;

  return {
    playerId: args.playerId,
    reason: "guess_correct",
    xpAwarded: Math.max(1, Math.round(args.awardedPoints * serverConfig.moledaoRewardXpMultiplier)),
    cuberAwarded,
    dropRate: serverConfig.moledaoCuberDropRate,
    roll,
    provider: serverConfig.moledaoPlatformApiUrl ? "moledao-api" : "mock",
    grantedAt: new Date().toISOString()
  };
}

export async function syncGuessReward(input: RewardSyncInput) {
  if (!serverConfig.moledaoPlatformApiUrl) {
    console.log(
      `[MoleDAO Reward Mock] ${input.player.nickname} earned ${input.reward.xpAwarded} XP` +
        (input.reward.cuberAwarded > 0 ? ` and ${input.reward.cuberAwarded} CUBER.` : ".")
    );
    return;
  }

  try {
    const response = await fetch(
      `${serverConfig.moledaoPlatformApiUrl.replace(/\/$/, "")}/api/integrations/pictionary/reward`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(serverConfig.moledaoPlatformApiKey
            ? {
                Authorization: `Bearer ${serverConfig.moledaoPlatformApiKey}`
              }
            : {})
        },
        body: JSON.stringify({
          source: "decentdraw",
          event: "guess_correct",
          roomId: input.roomId,
          roomCode: input.roomCode,
          turnId: input.turnId,
          playerId: input.player.id,
          nickname: input.player.nickname,
          walletAddress: input.player.walletAddress,
          awardedPoints: input.awardedPoints,
          reward: input.reward
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Reward sync failed with status ${response.status}`);
    }
  } catch (error) {
    console.warn("Failed to sync MoleDAO reward", error);
  }
}
