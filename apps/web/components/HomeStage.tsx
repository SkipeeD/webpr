"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { HOME_LEAVE_MS } from "@/lib/motion";

/**
 * Hands the home screen over to the survey. Following a link marked data-begin first fades
 * everything marked .home-hud, leaving just the scene, which is exactly where the survey picks up.
 */
export function HomeStage({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number>(undefined);

  useEffect(() => {
    router.prefetch("/survey");
    return () => window.clearTimeout(timer.current);
  }, [router]);

  function onClickCapture(e: MouseEvent) {
    const link = (e.target as Element).closest("a[data-begin]");
    // Opening in a new tab or window stays the browser's business.
    if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();
    if (leaving) return;
    setLeaving(true);
    timer.current = window.setTimeout(
      () => router.push(link.getAttribute("href")!),
      HOME_LEAVE_MS,
    );
  }

  return (
    <div
      className="contents"
      data-leaving={leaving}
      style={{ "--home-leave": `${HOME_LEAVE_MS}ms` } as CSSProperties}
      onClickCapture={onClickCapture}
    >
      {children}
    </div>
  );
}
