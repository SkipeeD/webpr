import { tk, useSvgId } from "@/components/scenes/svg";

export type BodyKind =
  | "nebula"
  | "main"
  | "redGiant"
  | "supergiant"
  | "critical"
  | "supernova"
  | "scorched"
  | "planetary"
  | "whiteDwarf"
  | "neutron"
  | "blackHole";

export const BODY_NAMES: Record<BodyKind, string> = {
  nebula: "stellar nebula",
  main: "main-sequence star",
  redGiant: "red giant",
  supergiant: "red supergiant",
  critical: "supergiant, critical",
  supernova: "supernova",
  scorched: "stripped star",
  planetary: "planetary nebula",
  whiteDwarf: "white dwarf",
  neutron: "neutron star",
  blackHole: "black hole",
};

const LABELS: Record<BodyKind, string> = {
  nebula: "Stellar nebula: rose and blue gas threaded with dust",
  main: "Main-sequence star: a white-gold sphere with a breathing corona and soft diffraction spikes",
  redGiant: "Red giant: a vast orange sphere with large convection cells",
  supergiant:
    "Red supergiant: a deep red, boiling sphere inside a clumpy dust shell",
  critical:
    "A red supergiant swelling, white-hot at its heart, moments from collapse",
  supernova:
    "Supernova: a blinding white core flinging out a shell of rose filaments",
  scorched:
    "A star dimmed and knocked off centre, its outer gas stripped away by the blast",
  planetary:
    "Planetary nebula: an amber ring of gas around a teal interior and a tiny white core",
  whiteDwarf:
    "White dwarf: a single intense blue-white point with fine diffraction spikes",
  neutron:
    "Neutron star: a hard point of light in a small blue wind nebula, two faint beams from its poles",
  blackHole:
    "Black hole: a black shadow edged by a thin ring of light, its disk bent over the top",
};

/*
 * Texture comes from SVG noise (feTurbulence). The feColorMatrix rows tint that noise; they
 * are numbers, not colours, so they can't be tokens. Every visible colour is a token.
 * Masks use plain white/black because they encode visibility, not colour.
 */

/** One player's star, drawn for its current life stage. Fills its parent square. */
export function CelestialBody({
  kind,
  mass,
}: {
  kind: BodyKind;
  mass: number;
}) {
  const id = useSvgId();
  const u = (name: string) => `url(#${id}-${name})`;
  const d = (name: string) => `${id}-${name}`;
  const r = Math.round(Math.max(28, Math.min(52, 24 + mass * 4)));

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={LABELS[kind]}
      className="block size-full overflow-visible"
    >
      {kind === "nebula" && (
        <>
          <defs>
            <filter id={d("n1")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.014"
                numOctaves="5"
                seed="3"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 1  0 0 0 0 0.36  0 0 0 0 0.6  3.2 0 0 0 -1.3"
              />
            </filter>
            <filter id={d("n2")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.011"
                numOctaves="5"
                seed="11"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.36  0 0 0 0 0.45  0 0 0 0 0.95  3 0 0 0 -1.15"
              />
            </filter>
            <filter id={d("n3")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.022"
                numOctaves="4"
                seed="5"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.03  0 0 0 0 0.03  0 0 0 0 0.08  4.5 0 0 0 -2.4"
              />
            </filter>
            <radialGradient id={d("ng")}>
              <stop offset="0.2" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </radialGradient>
            <mask id={d("nm")}>
              <circle cx="100" cy="100" r="100" fill={u("ng")} />
            </mask>
          </defs>
          <g mask={u("nm")}>
            <rect width="200" height="200" filter={u("n2")} />
            <rect width="200" height="200" filter={u("n1")} opacity="0.9" />
            <rect width="200" height="200" filter={u("n3")} />
          </g>
        </>
      )}

      {kind === "main" && (
        <>
          <defs>
            <radialGradient id={d("mh")}>
              <stop
                offset="0"
                stopColor={tk("star-sun-light")}
                stopOpacity="0.55"
              />
              <stop
                offset="0.42"
                stopColor={tk("star-sun-light")}
                stopOpacity="0.18"
              />
              <stop
                offset="0.76"
                stopColor={tk("scene-yellow")}
                stopOpacity="0.03"
              />
              <stop offset="1" stopColor={tk("scene-yellow")} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={d("ms")} cx="0.46" cy="0.44" r="0.56">
              <stop offset="0" stopColor={tk("star-white")} />
              <stop offset="0.4" stopColor={tk("star-cream")} />
              <stop offset="0.7" stopColor={tk("star-sun-light")} />
              <stop offset="0.9" stopColor={tk("star-sun")} />
              <stop offset="1" stopColor={tk("star-sun-edge")} />
            </radialGradient>
            <radialGradient id={d("mr")}>
              <stop
                offset="0.84"
                stopColor={tk("star-ember")}
                stopOpacity="0"
              />
              <stop
                offset="0.97"
                stopColor={tk("star-ember")}
                stopOpacity="0.4"
              />
              <stop offset="1" stopColor={tk("star-ember")} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={d("mg")}>
              <stop offset="0.5" stopColor={tk("star-sun-light")} />
              <stop
                offset="1"
                stopColor={tk("star-sun-light")}
                stopOpacity="0"
              />
            </radialGradient>
            <radialGradient id={d("mc")}>
              <stop offset="0.4" stopColor={tk("star-white")} />
              <stop offset="1" stopColor={tk("star-white")} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle
            className="sun-corona"
            cx="100"
            cy="100"
            r="120"
            fill={u("mh")}
          />
          <circle
            className="sun-glow"
            cx="100"
            cy="100"
            r="62"
            fill={u("mg")}
            opacity="0.26"
          />
          <g className="sun-spikes" fill={tk("star-cream")}>
            <g transform="rotate(0 100 100)">
              <polygon
                className="sun-ray sun-ray-1"
                points="100,2 101.2,100 100,198 98.8,100"
                opacity="0.65"
              />
            </g>
            <g transform="rotate(90 100 100)">
              <polygon
                className="sun-ray sun-ray-2"
                points="100,2 101.2,100 100,198 98.8,100"
                opacity="0.65"
              />
            </g>
            <g transform="rotate(45 100 100)">
              <polygon
                className="sun-ray sun-ray-3"
                points="100,30 100.8,100 100,170 99.2,100"
                opacity="0.3"
              />
            </g>
            <g transform="rotate(135 100 100)">
              <polygon
                className="sun-ray sun-ray-4"
                points="100,30 100.8,100 100,170 99.2,100"
                opacity="0.3"
              />
            </g>
            <g transform="rotate(22 100 100)">
              <polygon
                className="sun-ray sun-ray-5"
                points="100,18 100.6,100 100,182 99.4,100"
                opacity="0.25"
              />
            </g>
            <g transform="rotate(112 100 100)">
              <polygon
                className="sun-ray sun-ray-6"
                points="100,18 100.6,100 100,182 99.4,100"
                opacity="0.25"
              />
            </g>
          </g>
          <circle cx="100" cy="100" r="38" fill={u("ms")} />
          <circle cx="100" cy="100" r="38" fill={u("mr")} />
          <circle cx="96" cy="95" r="22" fill={u("mc")} opacity="0.55" />
        </>
      )}

      {kind === "redGiant" && (
        <>
          <defs>
            <radialGradient id={d("rh")}>
              <stop
                offset="0"
                stopColor={tk("star-ember")}
                stopOpacity="0.45"
              />
              <stop offset="1" stopColor={tk("star-ember")} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={d("rs")}>
              <stop offset="0" stopColor={tk("star-peach")} />
              <stop offset="0.6" stopColor={tk("star-orange")} />
              <stop offset="0.9" stopColor={tk("star-brick")} />
              <stop offset="1" stopColor={tk("star-oxblood")} />
            </radialGradient>
            <filter id={d("rn")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.05"
                numOctaves="3"
                seed="9"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.45  0 0 0 0 0.1  0 0 0 0 0.02  2.4 0 0 0 -0.95"
              />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
            <filter id={d("rb")} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
          </defs>
          <circle cx="100" cy="100" r="98" fill={u("rh")} />
          <g filter={u("rb")}>
            <circle cx="100" cy="100" r="74" fill={u("rs")} />
            <circle cx="100" cy="100" r="74" filter={u("rn")} opacity="0.5" />
          </g>
        </>
      )}

      {kind === "supergiant" && (
        <>
          <defs>
            <filter id={d("se")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.03"
                numOctaves="5"
                seed="13"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.85  0 0 0 0 0.25  0 0 0 0 0.18  3.4 0 0 0 -1.4"
              />
            </filter>
            <radialGradient id={d("sr")}>
              <stop offset="0.42" stopColor="black" />
              <stop offset="0.62" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </radialGradient>
            <mask id={d("sm")}>
              <circle cx="100" cy="100" r="100" fill={u("sr")} />
            </mask>
            <radialGradient id={d("ss")}>
              <stop offset="0" stopColor={tk("star-apricot")} />
              <stop offset="0.55" stopColor={tk("star-rust")} />
              <stop offset="0.9" stopColor={tk("star-maroon")} />
              <stop offset="1" stopColor={tk("star-char")} />
            </radialGradient>
            <filter id={d("sd")} x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.03"
                numOctaves="3"
                seed="2"
              />
              <feDisplacementMap in="SourceGraphic" scale="12" />
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
            <filter id={d("sn")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.07"
                numOctaves="3"
                seed="6"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.3  0 0 0 0 0.02  0 0 0 0 0.02  2.6 0 0 0 -1"
              />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>
          <g mask={u("sm")}>
            <rect width="200" height="200" filter={u("se")} />
          </g>
          <g filter={u("sd")}>
            <circle cx="100" cy="100" r="60" fill={u("ss")} />
            <circle cx="100" cy="100" r="60" filter={u("sn")} opacity="0.55" />
          </g>
        </>
      )}

      {kind === "critical" && (
        <>
          <defs>
            <radialGradient id={d("cb")}>
              <stop offset="0" stopColor={tk("star-white")} />
              <stop offset="0.35" stopColor={tk("star-peach")} />
              <stop offset="0.75" stopColor={tk("star-flame")} />
              <stop offset="1" stopColor={tk("star-char")} />
            </radialGradient>
            <filter id={d("cd")} x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.035"
                numOctaves="3"
                seed="8"
              />
              <feDisplacementMap in="SourceGraphic" scale="14" />
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
            <filter id={d("cg")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <circle
            cx="100"
            cy="100"
            r="86"
            fill={tk("scene-yellow")}
            opacity="0.35"
            filter={u("cg")}
          />
          <circle
            cx="100"
            cy="100"
            r="70"
            fill={tk("scene-red-light")}
            opacity="0.35"
            filter={u("cg")}
          />
          <g filter={u("cd")}>
            <circle cx="100" cy="100" r="62" fill={u("cb")} />
          </g>
        </>
      )}

      {kind === "supernova" && (
        <>
          <defs>
            <filter id={d("xn")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="turbulence"
                baseFrequency="0.045"
                numOctaves="4"
                seed="7"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 1  0 0 0 0 0.45  0 0 0 0 0.62  5 0 0 0 -1.4"
              />
            </filter>
            <radialGradient id={d("xg")}>
              <stop offset="0.3" stopColor="black" />
              <stop offset="0.6" stopColor="white" />
              <stop offset="0.85" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </radialGradient>
            <mask id={d("xm")}>
              <circle cx="100" cy="100" r="100" fill={u("xg")} />
            </mask>
            <radialGradient id={d("xc")}>
              <stop offset="0" stopColor={tk("star-white")} />
              <stop offset="0.3" stopColor={tk("star-cream")} />
              <stop
                offset="0.6"
                stopColor={tk("scene-yellow")}
                stopOpacity="0.6"
              />
              <stop offset="1" stopColor={tk("scene-pink")} stopOpacity="0" />
            </radialGradient>
            <filter id={d("xb")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="0.8" />
            </filter>
          </defs>
          <g mask={u("xm")}>
            <rect width="200" height="200" filter={u("xn")} />
          </g>
          <circle cx="100" cy="100" r="62" fill={u("xc")} />
          <g fill={tk("star-white")} filter={u("xb")}>
            <polygon points="100,0 102,100 100,200 98,100" opacity="0.85" />
            <polygon points="0,100 100,98 200,100 100,102" opacity="0.85" />
            <polygon
              points="30,30 101.4,98.6 170,170 98.6,101.4"
              opacity="0.4"
            />
            <polygon
              points="170,30 101.4,101.4 30,170 98.6,98.6"
              opacity="0.4"
            />
          </g>
          <circle cx="100" cy="100" r="16" fill={tk("star-white")} />
        </>
      )}

      {kind === "scorched" && (
        <>
          <defs>
            <radialGradient id={d("kb")}>
              <stop offset="0" stopColor={tk("star-scorch-light")} />
              <stop offset="0.6" stopColor={tk("star-scorch")} />
              <stop offset="1" stopColor={tk("star-scorch-dark")} />
            </radialGradient>
            <filter id={d("kw")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.02 0.08"
                numOctaves="4"
                seed="12"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 1  0 0 0 0 0.45  0 0 0 0 0.45  3.6 0 0 0 -1.5"
              />
            </filter>
            <linearGradient id={d("km")} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0.5" stopColor="black" />
              <stop offset="0.65" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </linearGradient>
            <mask id={d("kk")}>
              <rect width="200" height="200" fill={u("km")} />
            </mask>
            <filter id={d("kd")} x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.05"
                numOctaves="2"
                seed="5"
              />
              <feDisplacementMap in="SourceGraphic" scale="10" />
              <feGaussianBlur stdDeviation="1" />
            </filter>
          </defs>
          <g mask={u("kk")}>
            <rect width="200" height="200" filter={u("kw")} opacity="0.85" />
          </g>
          <g filter={u("kd")}>
            <circle cx="96" cy="100" r={r} fill={u("kb")} />
          </g>
        </>
      )}

      {kind === "planetary" && (
        <>
          <defs>
            <filter id={d("pn")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.05"
                numOctaves="4"
                seed="17"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 1  0 0 0 0 0.55  0 0 0 0 0.3  3.2 0 0 0 -0.9"
              />
            </filter>
            <radialGradient id={d("pg")}>
              <stop offset="0" stopColor="black" />
              <stop offset="0.45" stopColor="black" />
              <stop offset="0.66" stopColor="white" />
              <stop offset="0.82" stopColor="white" stopOpacity="0.4" />
              <stop offset="1" stopColor="black" />
            </radialGradient>
            <mask id={d("pm")}>
              <ellipse cx="100" cy="100" rx="80" ry="70" fill={u("pg")} />
            </mask>
            <filter id={d("pa")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <filter id={d("pb")} x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="2.5" />
            </filter>
          </defs>
          <ellipse
            cx="100"
            cy="100"
            rx="44"
            ry="38"
            fill={tk("star-teal")}
            opacity="0.4"
            filter={u("pa")}
          />
          <g mask={u("pm")}>
            <rect width="200" height="200" filter={u("pn")} />
          </g>
          <circle
            cx="100"
            cy="100"
            r="5"
            fill={tk("star-blue-white")}
            filter={u("pb")}
          />
          <circle cx="100" cy="100" r="1.8" fill={tk("star-white")} />
        </>
      )}

      {kind === "whiteDwarf" && (
        <>
          <defs>
            <radialGradient id={d("wg")}>
              <stop
                offset="0"
                stopColor={tk("star-blue-white")}
                stopOpacity="0.6"
              />
              <stop
                offset="1"
                stopColor={tk("star-blue-glow")}
                stopOpacity="0"
              />
            </radialGradient>
            <filter id={d("wb")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="0.6" />
            </filter>
          </defs>
          <circle
            cx="100"
            cy="100"
            r={Math.round(18 + mass * 2.5)}
            fill={u("wg")}
          />
          <g fill={tk("star-spike")} filter={u("wb")}>
            <polygon points="100,40 100.8,100 100,160 99.2,100" opacity="0.7" />
            <polygon points="40,100 100,99.2 160,100 100,100.8" opacity="0.7" />
          </g>
          <circle
            cx="100"
            cy="100"
            r={Math.max(2.5, Math.min(6, 2 + mass * 0.4)).toFixed(1)}
            fill={tk("star-white")}
          />
        </>
      )}

      {kind === "neutron" && (
        <>
          <defs>
            <filter id={d("un")} x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="turbulence"
                baseFrequency="0.06"
                numOctaves="3"
                seed="31"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.5  0 0 0 0 0.65  0 0 0 0 1  3.5 0 0 0 -0.9"
              />
            </filter>
            <radialGradient id={d("ug")}>
              <stop offset="0" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </radialGradient>
            <mask id={d("um")}>
              <circle cx="100" cy="100" r="44" fill={u("ug")} />
            </mask>
            <linearGradient id={d("ub")} x1="0" y1="0" x2="1" y2="0">
              <stop
                offset="0"
                stopColor={tk("star-blue-white")}
                stopOpacity="0.6"
              />
              <stop
                offset="1"
                stopColor={tk("star-blue-white")}
                stopOpacity="0"
              />
            </linearGradient>
            <filter id={d("uf")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" />
            </filter>
          </defs>
          <g mask={u("um")}>
            <rect width="200" height="200" filter={u("un")} />
          </g>
          <g filter={u("uf")}>
            <polygon
              points="100,100 196,52 196,72"
              fill={u("ub")}
              transform="rotate(-36 100 100)"
            />
            <polygon
              points="100,100 196,52 196,72"
              fill={u("ub")}
              transform="rotate(144 100 100)"
            />
          </g>
          <circle
            cx="100"
            cy="100"
            r="6"
            fill={tk("star-blue-white")}
            filter={u("uf")}
          />
          <circle cx="100" cy="100" r="2.2" fill={tk("star-white")} />
        </>
      )}

      {kind === "blackHole" && (
        <>
          <defs>
            <linearGradient id={d("hd")} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={tk("star-white")} />
              <stop offset="0.3" stopColor={tk("star-disk-light")} />
              <stop offset="0.75" stopColor={tk("star-disk")} />
              <stop offset="1" stopColor={tk("star-disk-dark")} />
            </linearGradient>
            <filter id={d("ha")} x="-30%" y="-60%" width="160%" height="220%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
            <filter id={d("hb")} x="-30%" y="-60%" width="160%" height="220%">
              <feGaussianBlur stdDeviation="0.8" />
            </filter>
            <filter id={d("hc")} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
          </defs>
          <ellipse
            cx="100"
            cy="100"
            rx="70"
            ry="44"
            fill={tk("scene-orange")}
            opacity="0.2"
            filter={u("hc")}
          />
          <ellipse
            cx="100"
            cy="98"
            rx="50"
            ry="36"
            fill="none"
            stroke={u("hd")}
            strokeWidth="9"
            filter={u("ha")}
            opacity="0.9"
          />
          <ellipse
            cx="100"
            cy="98"
            rx="50"
            ry="36"
            fill="none"
            stroke={u("hd")}
            strokeWidth="2"
            filter={u("hb")}
          />
          <circle cx="100" cy="100" r="31" fill={tk("star-void")} />
          <circle
            cx="100"
            cy="100"
            r="32.5"
            fill="none"
            stroke={tk("star-photon-ring")}
            strokeWidth="1"
            filter={u("hb")}
          />
          <path
            d="M8 100 A92 12 0 0 0 192 100"
            fill="none"
            stroke={u("hd")}
            strokeWidth="8"
            filter={u("ha")}
          />
          <path
            d="M8 100 A92 12 0 0 0 192 100"
            fill="none"
            stroke={u("hd")}
            strokeWidth="2.2"
          />
        </>
      )}
    </svg>
  );
}
