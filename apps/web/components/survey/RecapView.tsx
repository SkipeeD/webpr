import { Button } from "@/components/Button";
import { GameScreen } from "@/components/GameScreen";
import { FinalFrame } from "@/components/scenes/DeepSky";
import { SkyBackdrop } from "@/components/scenes/SkyBackdrop";
import { TierStamp } from "@/components/TierStamp";
import { formatPoints, LY_PER_POINT } from "@/lib/format";
import { RESULTS, SURVEY } from "@/lib/sample";
import { TIERS } from "@/lib/tiers";

/** Tonight's log: where the survey reached and every answer. End of the survey, and /recap. */
export function RecapView() {
  const points = RESULTS.reduce((sum, r) => sum + r.points, 0);
  const bn = ((points * LY_PER_POINT) / 1e9).toFixed(1);
  const redshifts = RESULTS.filter((r) => r.tier === "redshift").length;

  return (
    <GameScreen scroll>
      <SkyBackdrop />
      <div className="z-1 relative flex min-h-dvh items-center justify-center px-4 py-12">
        <article className="recap-in shadow-paper relative box-border flex w-230 max-w-full -rotate-1 flex-wrap gap-9 bg-paper px-6 py-8 text-paper-ink md:px-11 md:pt-10 md:pb-9">
          <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-4">
            <header>
              <p className="label m-0 text-paper-label">
                Survey No. {SURVEY.number} — complete
              </p>
              <p className="lede m-0 mt-2 font-serif">Your telescope reached</p>
              <h1 className="display-lg m-0">
                {bn} billion{" "}
                <span className="text-paper-accent">light-years</span>
              </h1>
              <p className="num-sm m-0 mt-1.5 text-paper-ink-muted">
                {points} points ·{" "}
                {redshifts === 1 ? "one redshift" : `${redshifts} redshifts`} ·{" "}
                {SURVEY.nightsObserved + 1} nights observed
              </p>
            </header>

            <ol className="m-0 list-none border-t-2 border-paper-ink p-0">
              {RESULTS.map((r, i) => (
                <li
                  key={i}
                  className="grid min-h-11 grid-cols-[28px_minmax(0,1fr)_auto_52px] items-center gap-3 border-b border-paper-label/30"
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
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-[1_1_280px] flex-col items-center gap-4">
            <FinalFrame depth={points} />
            <p className="num-xs m-0 text-center text-paper-ink-muted">
              final frame · {bn} bn ly
            </p>
            <div className="flex w-full flex-col gap-2.5">
              <Button surface="paper">Copy result</Button>
              <Button surface="paper" variant="secondary">
                Save the page
              </Button>
            </div>
            <p className="num-sm m-0 text-paper-ink-muted">
              next survey in{" "}
              <strong className="font-medium text-paper-ink">06:42:10</strong>
            </p>
          </div>
        </article>
      </div>
    </GameScreen>
  );
}
