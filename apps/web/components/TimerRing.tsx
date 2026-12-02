"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type Props = {
  /** Seconds left when the target appears. */
  secondsLeft: number;
  total?: number;
};

/**
 * The target countdown, printed on the logbook card. It drains linearly and is measured against a
 * deadline, so it's still right after the tab has been hidden. It only shows the time: deciding
 * that time is up is the server's job (see docs/design-system/components/TimerRing). Preview:
 * the deadline is counted from when the target appears; live play passes the server's.
 */
export function TimerRing({ secondsLeft, total = 25 }: Props) {
  const ring = useRef<HTMLSpanElement>(null);
  const [seconds, setSeconds] = useState(secondsLeft);
  const [announced, setAnnounced] = useState("");

  useEffect(() => {
    const deadline = performance.now() + secondsLeft * 1000;
    const stepped = prefersReducedMotion();
    let frame = 0;
    let last = secondsLeft;
    const tick = () => {
      const left = Math.max(0, deadline - performance.now()) / 1000;
      const whole = Math.ceil(left);
      // Under reduced motion the ring moves once a second, with the number.
      const share = Math.min(1, (stepped ? whole : left) / total) * 100;
      ring.current?.style.setProperty("--share", `${share}%`);
      if (whole !== last) {
        // Only at 10s and 5s, not every second.
        for (const mark of [10, 5])
          if (whole <= mark && last > mark)
            setAnnounced(`${mark} seconds left`);
        last = whole;
        setSeconds(whole);
      }
      if (left > 0) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [secondsLeft, total]);

  const low = seconds <= 10;
  const edge = low ? "var(--paper-accent)" : "var(--paper-ink)";
  const fill = `color-mix(in srgb, var(--accent) ${low ? 45 : 35}%, transparent)`;
  const start = Math.min(1, secondsLeft / total) * 100;

  return (
    <>
      <span
        ref={ring}
        role="timer"
        aria-label={`${seconds} seconds left`}
        className={`num-md inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 ${low ? "text-paper-accent" : "text-paper-ink"}`}
        style={{
          borderColor: edge,
          background: `conic-gradient(${fill} 0 var(--share, ${start}%), transparent 0)`,
        }}
      >
        <span
          key={seconds}
          className={seconds <= 5 && seconds > 0 ? "timer-beat" : ""}
        >
          {seconds}
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {announced}
      </span>
    </>
  );
}
