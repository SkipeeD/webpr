"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { GameScreen } from "@/components/GameScreen";
import { FinalFrame } from "@/components/scenes/DeepSky";
import { SkyBackdrop } from "@/components/scenes/SkyBackdrop";
import { TierStamp } from "@/components/TierStamp";
import Link from "next/link";
import { formatPoints, LY_PER_POINT } from "@/lib/format";
import { keepsakeAt } from "@/lib/keepsakes";
import {
  formatShare,
  shareText,
  surveyApi,
  untilNextSurvey,
  type Chart,
  type KeptKeepsakeStep,
  type SurveyApi,
  type SurveyResult,
} from "@/lib/survey";
import { TIERS, type TierId } from "@/lib/tiers";

/** Tonight's log: where the survey reached and every answer. End of the survey, and /recap. */
export function RecapView({
  number,
  results,
  kept = [],
  api = surveyApi,
}: {
  number: number;
  results: SurveyResult[];
  /** Keepsakes kept tonight, shown under the answers. */
  kept?: KeptKeepsakeStep[];
  api?: Pick<SurveyApi, "chart" | "shared">;
}) {
  const [keptTonight, setKeptTonight] = useState(kept);
  // Click an answer to see the whole chart for that target. Loaded once per target.
  const [openAt, setOpenAt] = useState<number | null>(null);
  const [charts, setCharts] = useState<Record<number, Chart | "failed">>({});
  async function toggle(position: number) {
    setOpenAt((at) => (at === position ? null : position));
    if (charts[position] && charts[position] !== "failed") return;
    try {
      const chart = await api.chart(position);
      setCharts((c) => ({ ...c, [position]: chart }));
    } catch {
      setCharts((c) => ({ ...c, [position]: "failed" }));
    }
  }
  // The countdown to the next survey, ticking once a second. Empty until mounted, so the
  // server and the first browser render agree.
  const [countdown, setCountdown] = useState("");
  useEffect(() => {
    const tick = () => setCountdown(untilNextSurvey(new Date()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(shareText(number, results));
    setCopied(true);
    // Sharing keeps a keepsake. Never in the way of the copy itself.
    try {
      const more = await api.shared();
      if (more.length) setKeptTonight((k) => [...k, ...more]);
    } catch {}
  }

  const points = results.reduce((sum, r) => sum + r.points, 0);
  const bn = ((points * LY_PER_POINT) / 1e9).toFixed(1);
  const redshifts = results.filter((r) => r.tier === "redshift").length;

  return (
    <GameScreen scroll>
      <SkyBackdrop />
      <div className="z-1 relative flex min-h-dvh items-center justify-center px-4 py-12">
        <article className="recap-in shadow-paper relative box-border flex w-230 max-w-full -rotate-1 flex-wrap gap-9 bg-paper px-6 py-8 text-paper-ink md:px-11 md:pt-10 md:pb-9">
          <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-4">
            <header>
              <p className="label m-0 text-paper-label">
                Survey No. {number} — complete
              </p>
              <p className="lede m-0 mt-2 font-serif">Your telescope reached</p>
              <h1 className="display-lg m-0">
                {bn} billion{" "}
                <span className="text-paper-accent">light-years</span>
              </h1>
              <p className="num-sm m-0 mt-1.5 text-paper-ink-muted">
                {points} points ·{" "}
                {redshifts === 1 ? "one redshift" : `${redshifts} redshifts`}
              </p>
            </header>

            <ol className="m-0 list-none border-t-2 border-paper-ink p-0">
              {results.map((r, i) => (
                <li key={i} className="border-b border-paper-label/30">
                  <button
                    type="button"
                    aria-expanded={openAt === i + 1}
                    aria-controls={`chart-${i + 1}`}
                    onClick={() => void toggle(i + 1)}
                    className="grid min-h-11 w-full cursor-pointer grid-cols-[28px_minmax(0,1fr)_auto_52px] items-center gap-3 border-0 bg-transparent p-0 text-left text-inherit hover:bg-paper-label/10"
                  >
                    <span className="num-sm text-paper-ink-muted">{i + 1}</span>
                    <span
                      className={`hand-md truncate ${r.tier ? "text-paper-ink" : "text-paper-ink-faint line-through"}`}
                    >
                      {r.answer}
                    </span>
                    <span
                      className="recap-stamp justify-self-start"
                      style={{ animationDelay: `${240 + i * 50}ms` }}
                    >
                      <TierStamp tier={r.tier} />
                    </span>
                    <span
                      className={`num-md text-right ${r.tier ? TIERS[r.tier].paper : "text-paper-ink-faint"}`}
                    >
                      {formatPoints(r.points)}
                    </span>
                  </button>
                  {openAt === i + 1 && (
                    <ChartPanel id={`chart-${i + 1}`} chart={charts[i + 1]} />
                  )}
                </li>
              ))}
            </ol>

            {keptTonight.length > 0 && (
              <section aria-labelledby="kept-tonight" className="recap-in">
                <h2
                  id="kept-tonight"
                  className="label m-0 pb-1.5 text-paper-label"
                >
                  Kept tonight
                </h2>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {keptTonight.map(({ keepsake_id, step }) => {
                    const k = keepsakeAt(keepsake_id, step);
                    return (
                      k && (
                        <li key={keepsake_id} className="num-sm">
                          <span className="hand-md">{k.name}</span>
                          <span className="text-paper-ink-muted">
                            {" "}
                            · {k.line}
                          </span>
                        </li>
                      )
                    );
                  })}
                </ul>
                <Link
                  href="/keepsakes"
                  className="num-sm mt-1.5 inline-block text-paper-accent underline underline-offset-4"
                >
                  Your keepsakes {"->"}
                </Link>
              </section>
            )}
          </div>

          <div className="flex flex-[1_1_280px] flex-col items-center gap-4">
            <FinalFrame depth={points} />
            <p className="num-xs m-0 text-center text-paper-ink-muted">
              final frame · {bn} bn ly
            </p>
            <div className="flex w-full flex-col gap-2.5">
              <Button surface="paper" onClick={() => void copy()}>
                {copied ? "Copied" : "Copy result"}
              </Button>
              <ButtonLink href="/" surface="paper" variant="secondary">
                Back to the observatory
              </ButtonLink>
            </div>
            <p className="num-sm m-0 text-paper-ink-muted">
              next survey in{" "}
              <strong className="font-medium text-paper-ink">
                {countdown}
              </strong>
            </p>
          </div>
        </article>
      </div>
    </GameScreen>
  );
}

/** The whole chart for one target: every answer, its share and what it's worth tonight.
 *  Filter by tier to find the rare ones without scrolling past the common ones. */
function ChartPanel({
  id,
  chart,
}: {
  id: string;
  chart: Chart | "failed" | undefined;
}) {
  const [only, setOnly] = useState<TierId | null>(null);
  if (chart === undefined)
    return (
      <p id={id} className="num-sm m-0 py-3 pl-10 text-paper-ink-muted">
        Reading the chart…
      </p>
    );
  if (chart === "failed")
    return (
      <p id={id} className="num-sm m-0 py-3 pl-10 text-paper-ink-muted">
        The chart didn&apos;t load. Try again.
      </p>
    );
  const counts = new Map<TierId, number>();
  for (const a of chart.answers)
    counts.set(a.tier, (counts.get(a.tier) ?? 0) + 1);
  const tiers = (Object.keys(TIERS) as TierId[]).filter((t) => counts.has(t));
  const shown = only
    ? chart.answers.filter((a) => a.tier === only)
    : chart.answers;
  const chip =
    "num-xs cursor-pointer border border-paper-ink/30 bg-transparent px-2 py-0.5 text-paper-ink aria-pressed:border-paper-ink aria-pressed:bg-paper-ink aria-pressed:text-paper";
  return (
    <div id={id} className="pb-4 pl-10">
      <p className="label m-0 pb-2 text-paper-label">
        {chart.prompt} · {chart.total} answers on the chart
      </p>
      <div
        role="group"
        aria-label="Show answers by tier"
        className="flex flex-wrap gap-1.5 pb-2.5"
      >
        <button
          type="button"
          aria-pressed={only === null}
          onClick={() => setOnly(null)}
          className={chip}
        >
          All {chart.answers.length}
        </button>
        {tiers.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={only === t}
            onClick={() => setOnly(t)}
            className={chip}
          >
            {TIERS[t].name} {counts.get(t)}
          </button>
        ))}
      </div>
      <ol className="no-scrollbar m-0 max-h-80 list-none overflow-y-auto p-0 pb-6 [mask-image:linear-gradient(to_bottom,black_85%,transparent)]">
        {shown.map((a) => (
          <li
            key={a.answer}
            className={`num-sm grid grid-cols-[minmax(0,1fr)_auto_auto_40px] items-baseline gap-3 py-0.5 ${a.yours ? "font-medium" : ""}`}
          >
            <span className="truncate">
              {a.answer}
              {a.yours && <span className="text-paper-accent"> ← yours</span>}
            </span>
            <span className="text-paper-ink-muted">{formatShare(a.share)}</span>
            <span className={TIERS[a.tier].paper.split(" ")[0]}>
              {TIERS[a.tier].name}
            </span>
            <span className="text-right">{formatPoints(a.points)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
