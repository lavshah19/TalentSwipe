import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type TestAgent from "supertest/lib/agent";
import { io as connectClient, type Socket } from "socket.io-client";
import app from "../src/app";
import { attachSocketServer } from "../src/lib/socket";
import { registerChatHandlers } from "../src/modules/chat/socket/chat.socket";

// A real HTTP + Socket.IO server on a random port, and clients that connect like the browser.

export async function startSocketServer() {
  const http: Server = createServer(app);
  const sockets = attachSocketServer(http);
  registerChatHandlers(sockets.io);
  await new Promise<void>((resolve) => http.listen(0, resolve));
  await sockets.ready;
  const url = `http://localhost:${(http.address() as AddressInfo).port}`;
  return { url, sockets, close: () => sockets.close() };
}

export const ticketOf = async (agent: TestAgent) =>
  ((await agent.get("/api/auth/socket-ticket").expect(200)).body as { data: { ticket: string } })
    .data.ticket;

// Resolves with the connected socket, or rejects with the server's connect_error message.
export function connectWithTicket(url: string, ticket: string): Promise<Socket> {
  const socket = connectClient(url, {
    auth: { ticket },
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
  });
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", (err) => {
      socket.close();
      reject(err);
    });
  });
}

export const connectAs = async (url: string, agent: TestAgent) =>
  connectWithTicket(url, await ticketOf(agent));

// The next `event` on `socket`, or a rejection after `ms`.
export function nextEvent<T>(socket: Socket, event: string, ms = 2000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no "${event}" within ${ms}ms`)), ms);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}
