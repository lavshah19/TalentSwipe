"use client";

import { useEffect, useEffectEvent } from "react";
import { io, type Socket } from "socket.io-client";
import { API_URL, http } from "./api-client";

// One Socket.IO connection per tab, opened on first use. The server wants a short-lived ticket
// (cookies don't reach it cross-origin), so every connect and reconnect fetches a fresh one.
let socket: Socket | null = null;

function getSocket() {
  socket ??= io(API_URL, {
    auth: (send) => {
      http.get<{ data: { ticket: string } }>("/api/auth/socket-ticket").then(
        (r) => send({ ticket: r.data.data.ticket }),
        () => send({}), // not signed in: the server refuses, and pages fall back to polling
      );
    },
  });
  return socket;
}

// On logout: the next user in this tab must not get this user's events.
export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

// Run `handler` for every `event` the server pushes while the component is mounted.
export function useSocketEvent<T>(event: string, handler: (data: T) => void) {
  const onEvent = useEffectEvent(handler);
  useEffect(() => {
    const s = getSocket();
    const listener = (data: T) => onEvent(data);
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event]);
}
