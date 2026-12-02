"use client";

import { useRouter } from "next/navigation";
import { AnswerInput } from "@/components/AnswerInput";

/** Preview wiring: logging an answer goes to the reveal. Replaced by the WebSocket message later. */
export function RoundAnswer({ status }: { status: string }) {
  const router = useRouter();
  return (
    <AnswerInput
      label="Your observation"
      secondsLeft={12}
      status={status}
      initialValue="Hyo"
      submitLabel="Log it ↵"
      onSubmit={() => router.push("/observatory/reveal")}
    />
  );
}
