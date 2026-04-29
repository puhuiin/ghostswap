import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { NextResponse } from "next/server";

import { mintCandidateSchema } from "@decentdraw/shared";

function dataUrlToBuffer(dataUrl: string) {
  const [, base64] = dataUrl.split(",");

  if (!base64) {
    throw new Error("Invalid data URL.");
  }

  return Buffer.from(base64, "base64");
}

function gatewayUrl(hash: string) {
  const base = process.env.NEXT_PUBLIC_APP_ORIGIN ?? "http://localhost:3000";
  return `${base}/mock-ipfs/${hash}.json`;
}

async function uploadToPinata(candidate: ReturnType<typeof mintCandidateSchema.parse>, includeWord: boolean) {
  const pinataJwt = process.env.PINATA_JWT;

  if (!pinataJwt) {
    return null;
  }

  const imageDataUrl = candidate.imageDataUrl;

  if (!imageDataUrl) {
    throw new Error("Mint candidate is missing image data.");
  }

  const pngBuffer = dataUrlToBuffer(imageDataUrl);
  const formData = new FormData();
  formData.append("file", new Blob([pngBuffer]), `${candidate.id}.png`);

  const imageUpload = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pinataJwt}`
    },
    body: formData
  });

  if (!imageUpload.ok) {
    throw new Error("Pinata image upload failed.");
  }

  const imageJson = (await imageUpload.json()) as { IpfsHash: string };
  const metadata = {
    name: `DecentDraw ${candidate.roomId} ${candidate.turnId}`,
    description: "Realtime multiplayer sketch minted from DecentDraw.",
    image: `ipfs://${imageJson.IpfsHash}`,
    attributes: [
      { trait_type: "room", value: candidate.roomId },
      { trait_type: "drawer", value: candidate.drawerId },
      { trait_type: "createdAt", value: candidate.createdAt },
      ...(includeWord ? [{ trait_type: "word", value: candidate.word }] : [])
    ]
  };

  const metadataUpload = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pinataJwt}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(metadata)
  });

  if (!metadataUpload.ok) {
    throw new Error("Pinata metadata upload failed.");
  }

  const metadataJson = (await metadataUpload.json()) as { IpfsHash: string };

  return {
    tokenUri: `ipfs://${metadataJson.IpfsHash}`,
    provider: "pinata" as const
  };
}

async function writeLocalMock(candidate: ReturnType<typeof mintCandidateSchema.parse>, includeWord: boolean) {
  const hash = createHash("sha256")
    .update(`${candidate.id}:${candidate.turnId}:${candidate.createdAt}`)
    .digest("hex")
    .slice(0, 24);
  const outputDir = join(process.cwd(), "public", "mock-ipfs");

  await mkdir(outputDir, { recursive: true });

  if (candidate.imageDataUrl) {
    await writeFile(join(outputDir, `${hash}.png`), dataUrlToBuffer(candidate.imageDataUrl));
  }

  const metadata = {
    name: `DecentDraw ${candidate.roomId} ${candidate.turnId}`,
    description: "Realtime multiplayer sketch minted from DecentDraw.",
    image: `${process.env.NEXT_PUBLIC_APP_ORIGIN ?? "http://localhost:3000"}/mock-ipfs/${hash}.png`,
    attributes: [
      { trait_type: "room", value: candidate.roomId },
      { trait_type: "drawer", value: candidate.drawerId },
      { trait_type: "createdAt", value: candidate.createdAt },
      ...(includeWord ? [{ trait_type: "word", value: candidate.word }] : [])
    ]
  };

  await writeFile(join(outputDir, `${hash}.json`), JSON.stringify(metadata, null, 2), "utf8");

  return {
    tokenUri: gatewayUrl(hash),
    provider: "mock" as const
  };
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
      candidate: unknown;
      includeWord?: boolean;
    };

    const candidate = mintCandidateSchema.parse(payload.candidate);
    const pinataResult = await uploadToPinata(candidate, Boolean(payload.includeWord));

    if (pinataResult) {
      return NextResponse.json(pinataResult);
    }

    return NextResponse.json(await writeLocalMock(candidate, Boolean(payload.includeWord)));
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Upload failed."
      },
      { status: 500 }
    );
  }
}
