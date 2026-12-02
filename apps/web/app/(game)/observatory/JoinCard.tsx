"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";

// No 0/O or 1/I: codes get read out loud.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Preview only: the API will create the observatory and return its code. */
function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function JoinCard() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const valid = /^[A-Z0-9]{4}$/.test(code);

  function join(e: FormEvent) {
    e.preventDefault();
    if (valid) router.push(`/observatory/${code}`);
  }

  return (
    <LogbookCard
      tilt={-1.5}
      className="flex flex-col gap-5 px-6 pt-5 pb-6 [--rule:36px]"
    >
      <div className="flex flex-col gap-2">
        <p className="label m-0 text-paper-label">Start an observatory</p>
        <Button
          surface="paper"
          className="self-start"
          onClick={() => router.push(`/observatory/${newCode()}`)}
        >
          New observatory →
        </Button>
      </div>

      <form
        onSubmit={join}
        className="flex flex-col gap-2 border-t-2 border-paper-ink pt-4"
      >
        <label htmlFor="code" className="label text-paper-label">
          Or join with a code
        </label>
        <div className="flex items-center gap-3">
          <input
            id="code"
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 4),
              )
            }
            placeholder="K7Q2"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            className="h-14 w-40 border-0 border-b-2 border-paper-ink bg-transparent p-0 font-serif text-[44px] leading-none tracking-[0.12em] text-paper-ink placeholder:text-paper-ink/30 focus-visible:border-paper-accent focus-visible:outline-none"
          />
          <Button
            type="submit"
            surface="paper"
            variant="secondary"
            disabled={!valid}
          >
            Join
          </Button>
        </div>
      </form>
    </LogbookCard>
  );
}
