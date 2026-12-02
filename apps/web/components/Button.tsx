import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary";
type Surface = "sky" | "paper";

type Style = { variant?: Variant; surface?: Surface; size?: "md" | "lg" };

function classes({ variant = "primary", surface = "sky", size = "md" }: Style) {
  const outline = surface === "sky" ? "border-ink" : "border-paper-ink";
  const fill =
    variant === "primary"
      ? "bg-accent text-on-accent hover:bg-accent-strong"
      : surface === "sky"
        ? "bg-transparent text-ink hover:bg-sky-1"
        : "bg-transparent text-paper-ink hover:bg-paper-ink/5";
  const height = size === "lg" ? "h-14 px-8 text-lg" : "h-12 px-6";
  return `button inline-flex items-center justify-center gap-2 rounded-full border-2 ${outline} ${fill} ${height} transition-[color,background-color,border-color,scale] duration-120 ease-[var(--ease-entrance)] motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40`;
}

/** Pill button. One primary per screen. */
export function Button({
  variant,
  surface,
  size,
  className = "",
  ...props
}: Style & ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`${classes({ variant, surface, size })} ${className}`}
      {...props}
    />
  );
}

/** A link that looks like a Button, for navigation. */
export function ButtonLink({
  variant,
  surface,
  size,
  className = "",
  ...props
}: Style & ComponentProps<typeof Link>) {
  return (
    <Link
      className={`${classes({ variant, surface, size })} no-underline ${className}`}
      {...props}
    />
  );
}
