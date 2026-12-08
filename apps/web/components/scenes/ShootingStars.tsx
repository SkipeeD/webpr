"use client";

import { useEffect, useRef } from "react";
import { shootingPath } from "@/lib/shooting-star";
import { tk, useSvgId } from "./svg";

// How often each comes round, and when it first does. The cycles don't divide into each other,
// so the sky never settles into a pattern.
const SHOOTING_STARS = [
  { every: 11, first: 1.5 },
  { every: 17, first: 6 },
  { every: 14, first: 9.5 },
];

/** Move a star's path somewhere new. Only ever called while the star is unseen. */
function relocate(path: Element) {
  const { x, y, angle } = shootingPath();
  path.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
}

/** Now and then a star crosses the upper sky, each time from somewhere else. */
export function ShootingStars() {
  const tail = useSvgId();
  const sky = useRef<SVGGElement>(null);

  // Chosen in the browser, so the server and client render the same markup.
  useEffect(() => {
    Array.from(sky.current!.children).forEach(relocate);
  }, []);

  return (
    <>
      <linearGradient
        id={tail}
        gradientUnits="userSpaceOnUse"
        x1="-110"
        y1="0"
        x2="0"
        y2="0"
      >
        <stop offset="0" stopColor={tk("star-blue-white")} stopOpacity="0" />
        <stop offset="1" stopColor={tk("star-blue-white")} />
      </linearGradient>
      <g ref={sky}>
        {SHOOTING_STARS.map((s) => (
          <g key={s.every}>
            <g
              className="shooting-star"
              style={{
                animationDuration: `${s.every}s`,
                animationDelay: `${s.first}s`,
              }}
              // Each cycle starts invisible: the moment to move.
              onAnimationIteration={(e) =>
                relocate(e.currentTarget.parentElement!)
              }
            >
              <line
                x1="-110"
                x2="0"
                stroke={`url(#${tail})`}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle r="2.2" fill={tk("star-white")} />
            </g>
          </g>
        ))}
      </g>
    </>
  );
}
