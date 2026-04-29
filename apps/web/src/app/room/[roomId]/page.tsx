"use client";

import { useParams, useSearchParams } from "next/navigation";

import { RoomScene } from "@/components/room/room-scene";
import type { RoomVisibility, TransportKind } from "@decentdraw/shared";

const roomVisibilitySet = new Set<RoomVisibility>(["private", "matchmaking", "public"]);
const transportKindSet = new Set<TransportKind>(["mock", "websocket", "libp2p", "nim-relay"]);

export default function RoomPage() {
  const params = useParams<{ roomId: string }>();
  const searchParams = useSearchParams();
  const roomCode = searchParams.get("code") ?? undefined;
  const rawVisibility = searchParams.get("visibility");
  const rawIntent = searchParams.get("intent");
  const rawTransport = searchParams.get("transport");

  const visibility =
    rawVisibility && roomVisibilitySet.has(rawVisibility as RoomVisibility)
      ? (rawVisibility as RoomVisibility)
      : "private";
  const intent = rawIntent === "create" || rawIntent === "matchmake" ? rawIntent : "join";
  const transport =
    rawTransport && transportKindSet.has(rawTransport as TransportKind)
      ? (rawTransport as TransportKind)
      : "websocket";

  return (
    <RoomScene
      intent={intent}
      roomCode={roomCode}
      roomId={params.roomId}
      transport={transport}
      visibility={visibility}
    />
  );
}
