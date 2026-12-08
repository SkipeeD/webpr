import type { CSSProperties } from "react";
import { CelestialBody } from "@/components/multiplayer/CelestialBody";
import { passwordStars, textStars, type Point } from "@/lib/constellation";

export type Phase =
  | "idle"
  | "google"
  | "drawing"
  | "verifying"
  | "failed"
  | "recognise"
  | "collapse"
  | "ignite"
  | "rekindle"
  | "done";

type Props = {
  phase: Phase;
  registering: boolean;
  name: string;
  email: string;
  password: string;
  confirm: string;
};

const CENTRE = { x: 50, y: 50 };

/** The picture of what has been typed, and the star it collapses into. Decorative. */
export function ConstellationSky({
  phase,
  registering,
  name,
  email,
  password,
  confirm,
}: Props) {
  const lit = phase === "ignite" || phase === "rekindle" || phase === "done";
  const collapsing = phase === "collapse";
  const gathered = collapsing || lit;
  const recognised = phase === "recognise";
  const fade = phase === "failed" ? 0.35 : lit ? 0 : 1;
  const matches = password !== "" && confirm === password;

  const named = textStars("name", name);
  const secret = passwordStars(password.length);
  const others = [
    ...textStars("email", email).map((p) => ({
      ...p,
      size: 4,
      tint: "var(--ink)",
    })),
    ...secret.map((p, i) => ({
      ...p,
      key: `password-${i}`,
      size: 3.5,
      tint: "var(--star-blue-glow)",
    })),
    // Confirmation stars brighten only when the whole thing matches, never letter by letter.
    ...passwordStars(confirm.length).map((p, i) => ({
      ...p,
      key: `confirm-${i}`,
      size: matches ? 5 : 3,
      tint: matches ? "var(--star-spike)" : "var(--line-strong)",
    })),
  ];

  const count = named.length + others.length;
  const gas = Math.min(count, 40) * 0.006;
  const nebula = lit
    ? { opacity: 0, transform: "scale(0.18)" }
    : collapsing
      ? { opacity: 0.55, transform: "scale(0.18)" }
      : { opacity: 0.12 + gas, transform: `scale(${0.86 + gas})` };

  const star = (
    p: Point,
    i: number,
    size: number,
    tint: string,
  ): CSSProperties => {
    const at = gathered ? CENTRE : p;
    return {
      "--x": at.x,
      "--y": at.y,
      "--size": `${size}px`,
      "--tint": tint,
      opacity: fade,
      // Capped, so the last star has arrived before the new one lights.
      transitionDelay: gathered ? `${Math.min(i * 12, 200)}ms, 550ms` : "0ms",
    } as CSSProperties;
  };

  return (
    <div className="auth-sky relative aspect-square w-full" aria-hidden="true">
      <div className="auth-nebula absolute inset-[4%]" style={nebula}>
        <CelestialBody kind="nebula" mass={1} />
      </div>

      {named.slice(1).map((b, i) => {
        const a = named[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        return (
          <span
            key={b.key}
            className="auth-line"
            style={{
              left: `${a.x}%`,
              top: `${a.y}%`,
              width: `${Math.hypot(dx, dy)}%`,
              transform: `rotate(${Math.atan2(dy, dx)}rad)`,
              opacity: gathered
                ? 0
                : recognised
                  ? 1
                  : phase === "failed"
                    ? 0.15
                    : 0.5,
              transitionDelay: recognised ? `${i * 90}ms` : "0ms",
            }}
          />
        );
      })}

      {others.map((p, i) => (
        <span
          key={p.key}
          className="auth-star"
          style={star(p, i, p.size, p.tint)}
        >
          <span className="auth-dot" />
        </span>
      ))}

      {named.map((p, i) => (
        <span
          key={p.key}
          className="auth-star"
          style={star(p, i, 7, "var(--star-photon-ring)")}
        >
          <span
            className="auth-dot"
            style={{ transform: recognised ? "scale(1.57)" : undefined }}
          />
          {!gathered && (
            <span className="num-sm absolute -top-5 left-2 text-ink">
              {p.key.at(-1)}
            </span>
          )}
        </span>
      ))}

      {registering && (phase === "ignite" || phase === "done") && (
        <span className="auth-ring auth-shock" />
      )}
      {!registering && (phase === "rekindle" || phase === "done") && (
        <>
          <span className="auth-ring auth-halo" />
          <span className="auth-ring auth-halo" />
        </>
      )}
      {lit && (
        <div
          className={`absolute inset-1/4 ${registering ? "auth-born" : "auth-kindle"}`}
        >
          <CelestialBody kind="main" mass={1} />
        </div>
      )}
    </div>
  );
}
