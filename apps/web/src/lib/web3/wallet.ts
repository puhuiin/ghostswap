import { BrowserProvider, Contract, getAddress } from "ethers";

import { appEnv } from "@/lib/env";
import { sketchMinterAbi } from "@/lib/web3/sketch-minter-abi";

type EthereumWindow = Window & {
  ethereum?: {
    request: (payload: { method: string; params?: unknown[] }) => Promise<unknown>;
  };
};

function getEthereum() {
  return (window as EthereumWindow).ethereum;
}

function toHexChainId(chainId: number) {
  return `0x${chainId.toString(16)}`;
}

async function ensureChain() {
  const ethereum = getEthereum();

  if (!ethereum || appEnv.enableMintMock) {
    return;
  }

  const targetChainId = toHexChainId(appEnv.chainId);
  const currentChainId = (await ethereum.request({
    method: "eth_chainId"
  })) as string;

  if (currentChainId?.toLowerCase() === targetChainId.toLowerCase()) {
    return;
  }

  try {
    await ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetChainId }]
    });
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : `铸造前请先把钱包切换到链 ${appEnv.chainId}。`);
  }
}

export async function connectWallet() {
  const ethereum = getEthereum();

  if (!ethereum) {
    if (appEnv.enableMintMock) {
      return "0x000000000000000000000000000000000000dEaD";
    }

    throw new Error("未检测到浏览器钱包，请先安装并解锁钱包。");
  }

  const accounts = (await ethereum.request({
    method: "eth_requestAccounts"
  })) as string[];

  const account = accounts[0];

  if (!account) {
    throw new Error("钱包连接已取消。");
  }

  await ensureChain();

  return getAddress(account);
}

export async function mintSketchToken(tokenUri: string) {
  const ethereum = getEthereum();

  if (!ethereum || !appEnv.contractAddress || appEnv.enableMintMock) {
    return {
      tokenId: `${Date.now()}`,
      txHash: `mock_${Math.random().toString(16).slice(2, 12)}`,
      chainId: appEnv.chainId
    };
  }

  await ensureChain();

  const provider = new BrowserProvider(ethereum);
  const signer = await provider.getSigner();
  const contract = new Contract(appEnv.contractAddress, sketchMinterAbi, signer);
  const mintFn = contract.getFunction("mint");
  const predictedTokenId = await mintFn.staticCall(tokenUri);
  const tx = await mintFn.send(tokenUri);
  await tx.wait();

  return {
    tokenId: predictedTokenId.toString(),
    txHash: tx.hash,
    chainId: appEnv.chainId
  };
}
