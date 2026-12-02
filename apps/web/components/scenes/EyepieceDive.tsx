import { SceneCamera } from "./SceneCamera";
import { Spark, tk, useSvgId } from "./svg";

const GLASS = "770px 380px";

/**
 * Over the shoulder into the eyepiece, shown while an answer is checked. Plays once: the view
 * settles in, the astronomer leans to the glass, then the camera dives through it.
 */
export function EyepieceDive() {
  const glass = `${useSvgId()}-glass`;
  const rings = [
    { r: 250, pink: 0.7, blue: 0.9 },
    { r: 340, pink: 0.45, blue: 0.6 },
    { r: 450, pink: 0.25, blue: 0.35 },
  ];

  return (
    <SceneCamera
      anchor={{ x: 770, y: 380 }}
      viewBox={[1280, 800]}
      alignY="mid"
      className="camera-arrive camera-through"
    >
      <svg
        role="img"
        aria-label="Over the shoulder, very close: the yellow knitted hat, the eyepiece barrel and a glowing lens, with rings rippling out as the view dives in."
        viewBox="0 0 1280 800"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <defs>
          <radialGradient id={glass} cx="0.42" cy="0.4" r="0.7">
            <stop offset="0" stopColor={tk("scene-blue-light")} />
            <stop offset="0.55" stopColor={tk("sky-100")} />
            <stop offset="1" stopColor={tk("scene-ground")} />
          </radialGradient>
        </defs>
        <rect width="1280" height="800" fill={tk("sky-000")} />

        <g
          className="dive-rings"
          fill="none"
          strokeWidth="3"
          style={{ transformOrigin: GLASS }}
        >
          {rings.map(({ r, pink, blue }) => (
            <g key={r}>
              <circle
                cx="776"
                cy="374"
                r={r}
                stroke={tk("scene-pink")}
                opacity={pink}
              />
              <circle
                cx="764"
                cy="386"
                r={r}
                stroke={tk("scene-blue")}
                opacity={blue}
              />
            </g>
          ))}
          <circle
            cx="776"
            cy="374"
            r="580"
            stroke={tk("scene-pink")}
            opacity="0.15"
          />
        </g>

        <g fill={tk("ink")}>
          <Spark x={1110} y={140} s={0.8} />
          <Spark x={420} y={120} s={0.6} />
          <Spark x={1180} y={560} s={0.6} />
          <Spark x={980} y={680} s={0.5} />
        </g>

        <path d="M560 820 L700 470 L860 520 L800 820 Z" fill={tk("sky-100")} />
        <path
          d="M560 820 L700 470 L730 480 L600 820 Z"
          fill={tk("scene-blue")}
        />
        <circle cx="770" cy="380" r="172" fill={tk("scene-yellow")} />
        <circle cx="770" cy="380" r="150" fill={tk("sky-100")} />
        <circle cx="770" cy="380" r="136" fill={`url(#${glass})`} />
        <circle
          cx="770"
          cy="380"
          r="80"
          fill="none"
          stroke={tk("scene-blue-light")}
          strokeWidth="2"
          opacity="0.6"
        />
        <path
          d="M690 318 A100 100 0 0 1 760 280"
          fill="none"
          stroke={tk("ink")}
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.85"
        />
        <g fill={tk("ink")}>
          <circle cx="812" cy="420" r="3" />
          <circle cx="742" cy="440" r="2" />
          <circle cx="836" cy="350" r="2" />
        </g>

        {/* The astronomer's hat, leaning in to look. */}
        <g className="lean-close">
          <circle cx="170" cy="830" r="300" fill={tk("scene-yellow")} />
          <g stroke={tk("scene-yellow-dark")} strokeWidth="6">
            {[
              [20, 600],
              [80, 560],
              [140, 535],
              [200, 532],
              [260, 545],
              [320, 575],
              [380, 630],
              [430, 700],
            ].map(([x, y]) => (
              <line key={x} x1={x} y1={y} x2={x} y2="800" />
            ))}
          </g>
          <circle cx="170" cy="520" r="70" fill={tk("scene-pink")} />
        </g>
      </svg>
    </SceneCamera>
  );
}
