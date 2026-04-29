import { http, createConfig } from "wagmi";
import { mainnet, sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { defineChain } from "viem";

const hardhatLocal = defineChain({
  id: 31337,
  name: "Hardhat",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["http://127.0.0.1:8545"] },
  },
});

export const config = createConfig({
  chains: [hardhatLocal, sepolia, mainnet],
  connectors: [injected()],
  transports: {
    [hardhatLocal.id]: http(),
    [sepolia.id]: http(),
    [mainnet.id]: http(),
  },
});
