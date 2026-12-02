"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Props = {
  href: string;
  /** Advance after this delay (skipped instantly under reduced motion). */
  delayMs?: number;
  /** Also advance on any key press. */
  anyKey?: boolean;
  /** The delay is an animation (skipped under reduced motion), not reading time. Default true. */
  motion?: boolean;
};

/** Moves to the next screen after a delay or a key press. Renders nothing. */
export function AutoAdvance({
  href,
  delayMs,
  anyKey = false,
  motion = true,
}: Props) {
  const router = useRouter();

  useEffect(() => {
    const go = () => router.push(href);
    let timer: number | undefined;
    if (delayMs !== undefined) {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      timer = window.setTimeout(go, reduced && motion ? 0 : delayMs);
    }
    const onKey = (e: KeyboardEvent) => {
      // Leave Tab and modifier combos to the browser.
      if (e.key === "Tab" || e.metaKey || e.ctrlKey || e.altKey) return;
      go();
    };
    if (anyKey) window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [anyKey, delayMs, href, motion, router]);

  return null;
}
