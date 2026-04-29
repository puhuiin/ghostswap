import {
  createTransportEvent,
  parseTransportEvent,
  type TransportAdapter,
  type TransportConnectOptions,
  type TransportConnectionMeta,
  type TransportEvent,
  type TransportKind
} from "@decentdraw/shared";

export class WebSocketTransport implements TransportAdapter {
  public readonly kind: TransportKind;

  private socket?: WebSocket;
  private listeners = new Set<(event: TransportEvent) => void>();
  private pendingOpen?: Promise<TransportConnectionMeta>;
  private options?: TransportConnectOptions;
  private manualClose = false;

  public constructor(
    private readonly baseUrl: string,
    private readonly queryTransport: TransportKind = "websocket",
    kind: TransportKind = "websocket"
  ) {
    this.kind = kind;
  }

  public async connect(options: TransportConnectOptions): Promise<TransportConnectionMeta> {
    this.options = options;
    this.manualClose = false;

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      return {
        clientId: "connected",
        transport: this.kind,
        roomId: options.roomId
      };
    }

    const url = new URL(options.url ?? this.baseUrl);
    url.searchParams.set("transport", this.queryTransport);

    this.pendingOpen =
      this.pendingOpen ??
      new Promise<TransportConnectionMeta>((resolve, reject) => {
        const socket = new WebSocket(url);
        this.socket = socket;

        socket.addEventListener("message", (raw) => {
          try {
            const event = parseTransportEvent(JSON.parse(raw.data));
            this.listeners.forEach((listener) => listener(event));

            if (event.kind === "transport:ready") {
              resolve({
                clientId: event.payload.clientId,
                transport: this.kind,
                roomId: options.roomId
              });
            }
          } catch (error) {
            reject(error);
          }
        });

        socket.addEventListener("close", () => {
          this.pendingOpen = undefined;

          if (!this.manualClose) {
            this.listeners.forEach((listener) =>
              listener(
                createTransportEvent({
                  kind: "room:error",
                  roomId: options.roomId ?? "transport",
                  source: "client",
                  payload: {
                    code: "socket_closed",
                    message: "Connection dropped. Retry to reconnect.",
                    recoverable: true
                  }
                })
              )
            );
          }
        });

        socket.addEventListener("error", () => {
          reject(new Error("WebSocket connection failed."));
        });
      });

    return this.pendingOpen;
  }

  public async disconnect() {
    this.manualClose = true;
    this.socket?.close();
    this.socket = undefined;
    this.pendingOpen = undefined;
  }

  public send(event: TransportEvent) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("Transport is not connected.");
    }

    this.socket.send(JSON.stringify(event));
  }

  public subscribe(listener: (event: TransportEvent) => void) {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }
}
