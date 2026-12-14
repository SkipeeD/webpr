import { ButtonLink } from "@/components/Button";
import { GameScreen } from "@/components/GameScreen";
import { SkyBackdrop } from "@/components/scenes/SkyBackdrop";
import { RecapView } from "@/components/survey/RecapView";
import { getToday } from "@/lib/me.server";
import { fromRun } from "@/lib/survey";

/** Tonight's log, for coming back to after the survey. The survey itself ends on the same view. */
export default async function RecapPage() {
  const today = await getToday();
  if (today?.run?.finished)
    return (
      <RecapView
        number={today.number}
        results={today.run.results.map(fromRun)}
      />
    );

  return (
    <GameScreen>
      <SkyBackdrop />
      <div className="z-1 relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
        <p className="lede m-0 font-serif">
          {today
            ? "Tonight's log fills in as you observe. Finish the survey first."
            : "No survey tonight yet. The sky opens at midnight, Romanian time."}
        </p>
        <ButtonLink href={today ? "/survey" : "/"} variant="secondary">
          {today ? "Begin tonight's survey" : "Back to the observatory"}
        </ButtonLink>
      </div>
    </GameScreen>
  );
}
