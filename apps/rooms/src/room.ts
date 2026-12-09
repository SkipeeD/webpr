import { DurableObject } from "cloudflare:workers";

const SCENE_MS = 3000;

export class Room extends DurableObject<Env> {
  // A player connects: this runs once per new WebSocket.
  async fetch(_request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);

    const scene = (await this.ctx.storage.get<number>("scene")) ?? 0;
    server.send(JSON.stringify({ type: "hello", scene }));
    this.broadcast({ type: "players", count: this.ctx.getWebSockets().length });

    // The server's clock: the first player to arrive starts it.
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + SCENE_MS);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  // A player sent a message.
  webSocketMessage(_ws: WebSocket, message: string | ArrayBuffer) {
    this.broadcast({ type: "echo", text: String(message) });
  }

  // A player left.
  webSocketClose(ws: WebSocket, code: number) {
    ws.close(code);
    const count = this.ctx.getWebSockets().filter((s) => s !== ws).length;
    this.broadcast({ type: "players", count });
  }

  // The timer fired. Later: "end this round", "start the reveal".
  async alarm() {
    if (this.ctx.getWebSockets().length === 0) return;
    const scene = ((await this.ctx.storage.get<number>("scene")) ?? 0) + 1;
    await this.ctx.storage.put("scene", scene);
    this.broadcast({ type: "scene", scene });
    await this.ctx.storage.setAlarm(Date.now() + SCENE_MS);
  }

  private broadcast(message: object) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) ws.send(text);
  }
}
