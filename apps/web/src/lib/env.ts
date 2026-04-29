export const appEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "DecentDraw x MoleDAO",
  nodeWsUrl: process.env.NEXT_PUBLIC_NODE_WS_URL ?? "ws://localhost:8787",
  nimWsUrl: process.env.NEXT_PUBLIC_NIM_WS_URL ?? process.env.NEXT_PUBLIC_NODE_WS_URL ?? "ws://localhost:8787",
  moledaoPlatformUrl: process.env.NEXT_PUBLIC_MOLEDAO_PLATFORM_URL ?? "https://intern.moledao.io",
  contractAddress: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS,
  chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 11155111),
  enableMintMock: process.env.NEXT_PUBLIC_ENABLE_WEB3_MOCK === "true"
};
