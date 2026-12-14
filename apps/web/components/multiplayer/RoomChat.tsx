"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RoomChatMessage } from "@/lib/room-protocol";

type Props = {
  messages: RoomChatMessage[];
  myId: string | null;
  onSend: (text: string) => void;
};

/** A see-through chat over the sky: what players say, and who comes and goes. */
export function RoomChat({ messages, myId, onSend }: Props) {
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLOListElement>(null);
  const last = messages.at(-1)?.id;

  // Keep the newest line in view.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend(draft);
    setDraft("");
  }

  return (
    <section
      aria-label="Chat"
      className="flex w-full flex-col border border-line bg-sky-1/45 backdrop-blur-sm"
    >
      <ol
        ref={log}
        role="log"
        className="m-0 flex max-h-20 list-none flex-col gap-0.5 overflow-y-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-2 text-sm leading-5 sky-wide:max-h-[18dvh]"
      >
        {messages.map((m) =>
          m.from === null ? (
            <li key={m.id} className="text-ink-faint italic">
              {m.name} {m.text}
            </li>
          ) : (
            <li key={m.id} className="break-words text-ink">
              <strong className={m.from === myId ? "text-accent" : ""}>
                {m.name}
              </strong>{" "}
              {m.text}
            </li>
          ),
        )}
      </ol>
      <form onSubmit={submit} className="border-t border-line">
        <input
          aria-label="Say something"
          autoComplete="off"
          maxLength={160}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Say something ↵"
          className="h-10 w-full border-0 bg-transparent px-3 text-base text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-accent sm:text-sm"
        />
      </form>
    </section>
  );
}
