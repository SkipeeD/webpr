"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Must match --dive-out-ms in globals.css. */
const DIVE_OUT_MS = 550;

const DiveContext = createContext<(href: string) => void>(() => {});

/** Starts the zoom into the eyepiece, then navigates once it has played. */
export function useDive() {
  return useContext(DiveContext);
}

/**
 * Wraps a game screen. dive(href) sets data-diving, which zooms the scene's .camera-exit layer
 * and fades the .hud elements (see globals.css), then goes to href. Under reduced motion it
 * navigates straight away.
 */
export function DiveStage({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [diving, setDiving] = useState(false);
  const started = useRef(false);

  const dive = useCallback(
    (href: string) => {
      if (started.current) return;
      started.current = true;
      router.prefetch(href);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        router.push(href);
        return;
      }
      setDiving(true);
      window.setTimeout(() => router.push(href), DIVE_OUT_MS);
    },
    [router],
  );

  return (
    <DiveContext.Provider value={dive}>
      <div className="dive-stage contents" data-diving={diving}>
        {children}
      </div>
    </DiveContext.Provider>
  );
}
