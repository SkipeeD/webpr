"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Overline } from "@/components/GameScreen";
import { LogbookCard } from "@/components/LogbookCard";
import { PLANET_FLY_MS, prefersReducedMotion } from "@/lib/motion";
import { PLANETS, type PlanetKind } from "@/lib/planets";
import { HeroPlanet } from "./HeroPlanet";
import { PlanetArt } from "./PlanetArt";

/** Pick a planet to bring it close, then ask it for one fact after another. */
export function PlanetPlates() {
  const [picked, setPicked] = useState<PlanetKind | null>(null);
  const [fact, setFact] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  const slots = useRef(new Map<PlanetKind, HTMLButtonElement>());

  const planet = PLANETS.find((p) => p.kind === picked);
  const shown = planet ? fact % planet.facts.length : 0;
  const next = () => setFact((f) => f + 1);

  function pick(kind: PlanetKind) {
    if (kind === picked) return next();
    setPicked(kind);
    setFact(0);
  }

  function close() {
    if (picked) slots.current.get(picked)?.focus();
    setPicked(null);
  }

  // One camera move: the planet flies from its place in the row to the middle, pulling into
  // focus as it lands.
  useLayoutEffect(() => {
    const el = hero.current;
    if (!picked || !el) return;
    // On a narrow screen the row is below the fold of the planet.
    el.scrollIntoView?.({ block: "nearest" });
    const mini = slots.current.get(picked)?.querySelector("[data-mini]");
    if (!mini || !el.animate || prefersReducedMotion()) return;
    const from = mini.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const flight = el.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`,
          filter: "blur(0px)",
        },
        {
          offset: 0.7,
          transform: "translate(0px, 0px) scale(1.02)",
          filter: "blur(4px)",
        },
        { transform: "translate(0px, 0px) scale(1)", filter: "blur(0px)" },
      ],
      {
        duration: PLANET_FLY_MS,
        easing: "cubic-bezier(0.3, 0.7, 0.2, 1)",
        fill: "backwards",
      },
    );
    return () => flight.cancel();
  }, [picked]);

  return (
    <div className="relative z-1 flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 pt-4 md:px-12 md:pt-8">
        <div>
          <Overline>Observatory — between surveys</Overline>
          <h1 className="title m-0 pt-1">
            The planetary <em className="text-accent">plates</em>
          </h1>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <p className="num-sm m-0 hidden text-ink-faint md:block">
            {planet
              ? "click the planet for another fact"
              : "eight planets, nearest the Sun first"}
          </p>
          <Link
            href="/"
            className="num-sm py-1 text-ink underline underline-offset-4 hover:text-accent"
          >
            {"<-"} Back to the telescope
          </Link>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-4 md:px-12">
        {planet ? (
          <div className="flex w-full max-w-275 flex-wrap items-center justify-center gap-x-8 gap-y-5 lg:flex-nowrap lg:gap-x-16 [@media(orientation:landscape)_and_(min-width:36rem)]:flex-nowrap">
            <div
              key={planet.kind}
              ref={hero}
              className="@container relative z-20 aspect-square w-[min(400px,100%,38dvh)] shrink-0 scroll-mb-40 lg:w-[min(400px,40vw,60dvh)] [@media(orientation:landscape)_and_(min-width:36rem)]:w-[min(400px,34vw,55dvh)]"
            >
              <HeroPlanet planet={planet} onNext={next} />
            </div>

            <LogbookCard
              key={`card-${planet.kind}`}
              as="section"
              aria-label={planet.name}
              tilt={-1}
              tone={PLANETS.indexOf(planet) % 2 ? "info" : "action"}
              className="planet-card-in relative z-1 flex w-130 max-w-full min-w-0 flex-col gap-3 px-5 pt-5 pb-5 [--rule:36px] md:gap-3.5 md:px-7 md:pt-6 md:pb-6"
            >
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="absolute top-2 right-2 size-11 cursor-pointer border-0 bg-transparent text-2xl leading-none text-paper-ink"
              >
                ×
              </button>
              <p className="label m-0 text-paper-label">
                Pl. {planet.numeral} · {planet.distance} from the Sun
              </p>
              <h2 className="display-md m-0">{planet.name}</h2>
              <p className="m-0 font-serif text-xl italic text-paper-accent">
                {planet.tagline}
              </p>
              <dl className="m-0 grid grid-cols-3 gap-2.5 border-y border-paper-ink/25 py-2.5 font-mono">
                {(
                  [
                    ["day", planet.day],
                    ["year", planet.year],
                    ["known moons", planet.knownMoons],
                  ] as const
                ).map(([term, value]) => (
                  <div key={term}>
                    <dt className="num-xs text-paper-label">{term}</dt>
                    <dd className="num-sm m-0">{value}</dd>
                  </div>
                ))}
              </dl>
              {/* Tall enough for the longest fact, so the card doesn't jump. */}
              <div className="min-h-32" aria-live="polite">
                <p key={shown} className="planet-fact-in lede m-0 font-serif">
                  {planet.facts[shown]}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="num-xs text-paper-ink-muted">
                    fact {shown + 1} of {planet.facts.length}
                  </span>
                  <span className="flex gap-1.5" aria-hidden="true">
                    {planet.facts.map((f, i) => (
                      <span
                        key={f}
                        className={`size-1.75 rounded-full ${i === shown ? "bg-paper-accent" : "bg-paper-ink/25"}`}
                      />
                    ))}
                  </span>
                </div>
                <Button surface="paper" onClick={next}>
                  Another fact →
                </Button>
              </div>
            </LogbookCard>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5 text-center">
            <p className="title m-0 italic">
              Pick a planet to bring it closer.
            </p>
            <p className="num-sm m-0 text-ink-faint">
              Then click it again for another fact.
            </p>
          </div>
        )}
      </div>

      {/* Always in reach: stuck to the bottom, one row that scrolls sideways when narrow. */}
      <nav
        aria-label="Planets"
        className="sticky bottom-0 z-10 flex items-end justify-center-safe gap-x-1 overflow-x-auto border-t border-ink-faint/25 bg-sky-0 px-2 pt-1 pb-[max(8px,env(safe-area-inset-bottom))] md:gap-x-3.5 md:px-4 md:pt-3 md:pb-5"
      >
        {PLANETS.map((p, i) => (
          <button
            key={p.kind}
            ref={(el) => {
              if (el) slots.current.set(p.kind, el);
            }}
            type="button"
            onClick={() => pick(p.kind)}
            aria-pressed={p.kind === picked}
            className={`planet-pick flex min-w-17 shrink-0 cursor-pointer flex-col items-center gap-1 border-0 border-b-3 bg-transparent px-1 pt-2 pb-1.5 text-ink md:min-w-20 md:gap-1.5 md:px-1.5 md:pt-2.5 md:pb-2 lg:min-w-24 ${p.kind === picked ? "border-accent" : "border-transparent"} ${picked && p.kind !== picked ? "opacity-60" : ""}`}
          >
            <span
              data-mini
              className={`block ${p.kind === "jupiter" || p.kind === "saturn" ? "w-12 md:w-16" : "w-10 md:w-13"} [@media(max-height:35rem)]:w-9`}
            >
              <span
                className="planet-bob block"
                style={{ animationDelay: `${-i * 0.75}s` }}
              >
                <PlanetArt kind={p.kind} />
              </span>
            </span>
            <span className="num-sm">{p.name}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
