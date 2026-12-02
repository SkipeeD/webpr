import type { ComponentProps, ElementType } from "react";

type Props<T extends ElementType> = {
  as?: T;
  /** Tilt in degrees. The logbook is never perfectly square to the screen. */
  tilt?: number;
  /** "action" cards cast an accent shadow; "info" cards a quiet blue one. */
  tone?: "action" | "info";
} & Omit<ComponentProps<T>, "as">;

/** A page torn from the observing logbook: ruled cream paper on the night sky. */
export function LogbookCard<T extends ElementType = "div">({
  as,
  tilt = -2,
  tone = "action",
  className = "",
  style,
  ...props
}: Props<T>) {
  const Tag = as ?? "div";
  const shadow = tone === "action" ? "shadow-paper" : "shadow-paper-quiet";
  return (
    <Tag
      className={`ruled ${shadow} box-border ${className}`}
      style={{ transform: `rotate(${tilt}deg)`, ...style }}
      {...props}
    />
  );
}
