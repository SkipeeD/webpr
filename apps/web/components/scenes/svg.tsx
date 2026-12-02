import { useId } from "react";

/** A design token as an SVG paint value. SVG presentation attributes accept var(). */
export const tk = (token: string) => `var(--${token})`;

const SPARK = "M0 -7 L1.6 -1.6 L7 0 L1.6 1.6 L0 7 L-1.6 1.6 L-7 0 L-1.6 -1.6 Z";

/** Four-point star. Inherits fill from its group unless one is given. */
export function Spark({
  x,
  y,
  s,
  fill,
}: {
  x: number;
  y: number;
  s: number;
  fill?: string;
}) {
  return (
    <path
      d={SPARK}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={fill}
    />
  );
}

/** A unique id that is safe inside SVG url(#…) references. */
export function useSvgId() {
  return `svg${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}
