"use client";

import { useState, type FormEvent } from "react";
import { Button } from "./Button";
import { LogbookCard } from "./LogbookCard";
import { TimerRing } from "./TimerRing";

type Props = {
  /** Printed label: "Observation no. 3", "Your observation". */
  label: string;
  secondsLeft: number;
  /** Helper under the field: "so far · 205 pts", "2 of 6 logged". */
  status: string;
  submitLabel?: string;
  initialValue?: string;
  disabled?: boolean;
  onSubmit: (text: string) => void;
  /** Called on every change, for showing what you type to the other players. */
  onChange?: (text: string) => void;
};

/** The logbook card where the player writes one answer. Enter submits; Esc does nothing. */
export function AnswerInput({
  label,
  secondsLeft,
  status,
  submitLabel = "Look ↵",
  initialValue = "",
  disabled,
  onSubmit,
  onChange,
}: Props) {
  const [text, setText] = useState(initialValue);

  function submit(e: FormEvent) {
    e.preventDefault();
    const answer = text.trim();
    if (answer && !disabled) onSubmit(answer);
  }

  return (
    <LogbookCard
      as="form"
      onSubmit={submit}
      className="flex w-105 max-w-full flex-col gap-1.5 px-6 py-6 [--rule:40px]"
    >
      <div className="flex items-center justify-between">
        <label htmlFor="answer" className="label text-paper-label">
          {label}
        </label>
        <TimerRing secondsLeft={secondsLeft} />
      </div>
      <input
        id="answer"
        type="text"
        // The answer field is the whole point of the screen.
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={60}
        disabled={disabled}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange?.(e.target.value);
        }}
        placeholder="write your answer"
        className="hand-lg h-16 w-full border-0 bg-transparent p-0 text-paper-ink caret-paper-accent placeholder:text-paper-ink/45 focus-visible:outline-none"
      />
      <div className="flex items-center justify-between gap-3 pt-1.5">
        <span className="num-xs text-paper-ink-muted">{status}</span>
        <Button type="submit" surface="paper" disabled={disabled}>
          {submitLabel}
        </Button>
      </div>
    </LogbookCard>
  );
}
