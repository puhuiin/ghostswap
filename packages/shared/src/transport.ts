import type { TransportEvent } from "./events";
import type { Room, RoomSnapshot, TransportKind } from "./models";

export interface TransportConnectOptions {
  playerId: string;
  roomId?: string;
  url?: string;
  authToken?: string;
}

export interface TransportConnectionMeta {
  clientId: string;
  transport: TransportKind;
  roomId?: string;
}

export interface TransportSnapshot {
  room: Room;
  snapshot?: RoomSnapshot;
  version: number;
  lastEventAt: string;
}

export interface TransportAdapter {
  readonly kind: TransportKind;
  connect(options: TransportConnectOptions): Promise<TransportConnectionMeta>;
  disconnect(): Promise<void>;
  send(event: TransportEvent): Promise<void> | void;
  subscribe(listener: (event: TransportEvent) => void): () => void;
}
