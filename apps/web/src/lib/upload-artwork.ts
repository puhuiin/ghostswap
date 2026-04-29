import type { MintCandidate } from "@decentdraw/shared";

export async function uploadArtwork(candidate: MintCandidate, includeWord: boolean) {
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      candidate,
      includeWord
    })
  });

  if (!response.ok) {
    throw new Error("上传画作元数据失败。");
  }

  return (await response.json()) as {
    tokenUri: string;
    provider: "mock" | "pinata";
  };
}
