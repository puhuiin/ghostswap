import { gossipsub } from "@chainsafe/libp2p-gossipsub";
import { noise } from "@chainsafe/libp2p-noise";
import { mplex } from "@libp2p/mplex";
import { tcp } from "@libp2p/tcp";
import { webSockets } from "@libp2p/websockets";
import { createLibp2p, type Libp2p } from "libp2p";
import { fromString as uint8ArrayFromString, toString as uint8ArrayToString } from "uint8arrays";

import { parseTransportEvent, type TransportEvent } from "@decentdraw/shared";

export class Libp2pRelayBridge {
  private node?: Libp2p;

  public constructor(
    private readonly options: {
      enabled: boolean;
      topic: string;
      port: number;
      onEvent: (event: TransportEvent) => void;
    }
  ) {}

  public async start() {
    if (!this.options.enabled) {
      return;
    }

    this.node = await createLibp2p({
      addresses: {
        listen: [`/ip4/0.0.0.0/tcp/${this.options.port}`]
      },
      transports: [tcp(), webSockets()],
      connectionEncrypters: [noise()],
      streamMuxers: [mplex() as never],
      services: {
        pubsub: gossipsub() as never
      }
    });

    const pubsub = (this.node.services as { pubsub: {
      addEventListener: (name: string, listener: (event: { detail: { data: Uint8Array } }) => void) => void;
      subscribe: (topic: string) => void;
      publish: (topic: string, data: Uint8Array) => Promise<void>;
    } }).pubsub;

    pubsub.addEventListener("message", (event) => {
      try {
        const payload = JSON.parse(uint8ArrayToString(event.detail.data));
        this.options.onEvent(parseTransportEvent(payload));
      } catch (error) {
        console.warn("Failed to parse libp2p gossip event", error);
      }
    });
    pubsub.subscribe(this.options.topic);

    await this.node.start();
  }

  public async publish(event: TransportEvent) {
    if (!this.node) {
      return;
    }

    const pubsub = (this.node.services as { pubsub: {
      publish: (topic: string, data: Uint8Array) => Promise<void>;
    } }).pubsub;

    await pubsub.publish(
      this.options.topic,
      uint8ArrayFromString(JSON.stringify(event))
    );
  }
}
