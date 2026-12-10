"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  RejectReason,
  RoomMessage,
  RoomPlayer,
  RoomSnapshot,
} from "./room-protocol";

export type RoomStatus = "connecting" | "open" | "closed";

const TYPING_THROTTLE_MS = 120;
const RETRY_MS = [500, 1000, 2000, 4000];

/** One id per browser tab, so two tabs are two players (and a refresh is the same player). */
function playerId() {
  const key = "redshift:player-id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}

/**
 * Live connection to one stargazing room. Joins as `name`, reconnects on its own, and exposes the
 * room's state plus the few things a player can do: start, type, submit.
 * Pass `name = null` to stay disconnected until the player has picked one.
 */
export function useRoom(code: string, name: string | null) {
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [rejected, setRejected] = useState<RejectReason | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const socket = useRef<WebSocket | null>(null);
  /** Server clock minus ours, so every player's countdown agrees with the room's alarm. */
  const skew = useRef(0);
  const typingTimer = useRef<number | undefined>(undefined);
  const baseUrl = process.env.NEXT_PUBLIC_ROOMS_URL;

  useEffect(() => {
    if (!name || !baseUrl) return;
    let closedByUs = false;
    let attempt = 0;
    let retry: number | undefined;

    const connect = () => {
      setStatus("connecting");
      const ws = new WebSocket(`${baseUrl}/rooms/${code}/ws`);
      socket.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setStatus("open");
        const id = playerId();
        setMyId(id);
        ws.send(JSON.stringify({ type: "join", id, name }));
      };
      ws.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as RoomMessage;
        if (message.type === "state") {
          skew.current = message.now - Date.now();
          setNow(Date.now()); // fresh, so the countdown is right the moment the state arrives
          setSnapshot(message);
          setRejected(null);
        } else {
          setRejected(message.reason);
        }
      };
      ws.onclose = () => {
        if (closedByUs) return;
        setStatus("closed");
        retry = window.setTimeout(
          connect,
          RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)],
        );
      };
    };

    connect();
    return () => {
      closedByUs = true;
      window.clearTimeout(retry);
      window.clearTimeout(typingTimer.current);
      socket.current?.close();
    };
  }, [code, name, baseUrl]);

  // A light clock for countdowns, only while something is counting down.
  const endsAt = snapshot?.endsAt ?? null;
  useEffect(() => {
    if (endsAt === null) return;
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, [endsAt]);

  const send = useCallback((message: object) => {
    if (socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify(message));
    }
  }, []);

  const start = useCallback(() => send({ type: "start" }), [send]);
  const restart = useCallback(() => send({ type: "restart" }), [send]);

  const submit = useCallback(
    (text: string) => {
      window.clearTimeout(typingTimer.current);
      send({ type: "submit", text });
    },
    [send],
  );

  /** Tell the room what you're typing. Throttled, with the last value always sent. */
  const typing = useCallback(
    (text: string) => {
      window.clearTimeout(typingTimer.current);
      typingTimer.current = window.setTimeout(
        () => send({ type: "typing", text }),
        TYPING_THROTTLE_MS,
      );
    },
    [send],
  );

  const me: RoomPlayer | null =
    snapshot?.players.find((p) => p.id === myId) ?? null;
  const current =
    snapshot?.phase === "round"
      ? (snapshot.players[snapshot.turn] ?? null)
      : null;
  const secondsLeft =
    snapshot?.endsAt == null
      ? null
      : Math.max(0, Math.ceil((snapshot.endsAt - (now + skew.current)) / 1000));

  return {
    configured: Boolean(baseUrl),
    status,
    snapshot,
    me,
    /** Whose turn it is, during the round. */
    current,
    myTurn: current !== null && current.id === me?.id,
    secondsLeft,
    /** Why the last answer was refused, until the next state arrives. */
    rejected,
    start,
    restart,
    typing,
    submit,
  };
}
