"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { DIVE_OUT_MS, prefersReducedMotion } from "@/lib/motion";

const DiveContext = createContext<(then: () => void) => void>(() => {});

/** Starts the zoom into the scene's anchor, then runs `then` once it has played. */
export function useDive() {
  return useContext(DiveContext);
}

/**
 * Wraps a game screen. dive(then) sets data-diving, which zooms the scene's .camera-exit layer
 * and fades the .hud elements (see globals.css), then calls `then` (usually: show the next step).
 * Under reduced motion it calls `then` straight away.
 */
export function DiveStage({ children }: { children: ReactNode }) {
  const [diving, setDiving] = useState(false);
  const started = useRef(false);

  const dive = useCallback((then: () => void) => {
    if (started.current) return;
    started.current = true;
    if (prefersReducedMotion()) {
      then();
      return;
    }
    setDiving(true);
    window.setTimeout(then, DIVE_OUT_MS);
  }, []);

  return (
    <DiveContext.Provider value={dive}>
      <div
        className="dive-stage contents"
        data-diving={diving}
        style={{ "--dive-out-ms": `${DIVE_OUT_MS}ms` } as CSSProperties}
      >
        {children}
      </div>
    </DiveContext.Provider>
  );
}
