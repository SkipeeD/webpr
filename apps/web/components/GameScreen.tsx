import type { ReactNode } from "react";

/** Full-viewport night sky with print grain on top. Every game screen sits in one. */
export function GameScreen({
  children,
  scroll = false,
}: {
  children: ReactNode;
  scroll?: boolean;
}) {
  return (
    <main
      className={`relative min-h-[720px] bg-sky-0 text-ink ${scroll ? "min-h-dvh" : "h-dvh overflow-hidden"}`}
    >
      {children}
      <div className="grain" aria-hidden="true" />
    </main>
  );
}

/** Overline in the instrument face: "No. 142 — target 1 of 7". */
export function Overline({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`label m-0 text-ink-faint ${className}`}>{children}</p>;
}
