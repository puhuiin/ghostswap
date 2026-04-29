export const serverConfig = {
  host: process.env.NODE_HOST ?? "0.0.0.0",
  port: Number(process.env.NODE_PORT ?? 8787),
  libp2pEnabled: process.env.LIBP2P_ENABLED === "true",
  libp2pTopic: process.env.LIBP2P_TOPIC ?? "decentdraw-room-events",
  libp2pPort: Number(process.env.LIBP2P_PORT ?? 9901),
  moledaoPlatformApiUrl: process.env.MOLEDAO_PLATFORM_API_URL,
  moledaoPlatformApiKey: process.env.MOLEDAO_PLATFORM_API_KEY,
  moledaoRewardXpMultiplier: Number(process.env.MOLEDAO_REWARD_XP_MULTIPLIER ?? 1),
  moledaoCuberDropRate: Number(process.env.MOLEDAO_CUBER_DROP_RATE ?? 0.005)
};
