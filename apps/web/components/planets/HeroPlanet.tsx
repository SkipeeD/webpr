import type { CSSProperties } from "react";
import { tk } from "@/components/scenes/svg";
import type { Moon, Planet } from "@/lib/planets";
import { PlanetArt } from "./PlanetArt";

/** Design units (a 400-wide view) as a share of the planet's actual width. */
const cq = (n: number) => `${n / 4}cqw`;

function OrbitingMoon({
  moon,
  index,
  roll,
}: {
  moon: Moon;
  index: number;
  roll: number;
}) {
  // A head start spreads the moons around their orbits.
  const timing: CSSProperties = {
    animationDuration: `${moon.period}s`,
    animationDelay: `${-moon.period * ((index * 0.37 + 0.15) % 1)}s`,
  };
  const forwards = moon.retrograde ? "reverse" : "normal";
  const backwards = moon.retrograde ? "normal" : "reverse";
  return (
    <>
      <span
        className="absolute rounded-full border border-dashed border-ink-faint/20"
        style={{
          left: cq(-moon.orbit),
          top: cq(-moon.orbit),
          width: cq(moon.orbit * 2),
          height: cq(moon.orbit * 2),
        }}
      />
      <div
        className="planet-orbit absolute top-0 left-0"
        style={{ ...timing, animationDirection: forwards }}
      >
        <div
          className="absolute top-0 transform-3d"
          style={{ left: cq(moon.orbit) }}
        >
          {/* Undo the orbit's turn and tip, so the moon always faces us. */}
          <div
            className="planet-orbit absolute top-0 left-0"
            style={{ ...timing, animationDirection: backwards }}
          >
            <div
              className="absolute top-0 left-0 transform-3d"
              style={{ transform: `rotateX(-76deg) rotateZ(${roll}deg)` }}
            >
              <span
                className="absolute block rounded-full"
                style={{
                  width: cq(moon.size),
                  height: cq(moon.size),
                  left: cq(-moon.size / 2),
                  top: cq(-moon.size / 2),
                  background: `radial-gradient(circle at 35% 35%, ${tk(`moon-${moon.tone}-light`)}, ${tk(`moon-${moon.tone}`)} 68%, ${tk("planet-night")})`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/** The picked planet, close up: floating, turning, with its larger moons circling it. */
export function HeroPlanet({
  planet,
  onNext,
}: {
  planet: Planet;
  onNext: () => void;
}) {
  const roll = planet.kind === "uranus" ? 82 : 12;
  return (
    <div className="planet-float absolute inset-0 perspective-[1400px]">
      <div
        className="absolute inset-0 transform-3d"
        style={{ transform: `rotateZ(${-roll}deg)` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 size-0 transform-3d"
          style={{ transform: "rotateX(76deg)" }}
        >
          {planet.moons.map((m, i) => (
            <OrbitingMoon key={m.name} moon={m} index={i} roll={roll} />
          ))}
        </div>
        <div
          className="absolute inset-0 transform-3d"
          style={{ transform: `rotateZ(${roll}deg) translateZ(0)` }}
        >
          <button
            type="button"
            onClick={onNext}
            aria-label={`Another fact about ${planet.name}. Shown: ${planet.appearance}.`}
            className="absolute inset-0 cursor-pointer rounded-full border-0 bg-transparent p-0"
          >
            <PlanetArt kind={planet.kind} turning />
          </button>
        </div>
      </div>
    </div>
  );
}
