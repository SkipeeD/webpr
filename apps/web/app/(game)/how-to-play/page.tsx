import type { Metadata } from "next";
import { GameScreen } from "@/components/GameScreen";
import { StarrySky } from "@/components/scenes/StarrySky";

export const metadata: Metadata = { title: "How to play · Redshift" };

export default function HowToPlayPage() {
  return (
    <GameScreen scroll>
      <StarrySky />
      <div className="relative mx-auto flex max-w-150 flex-col gap-4 px-4 py-16">
        <h1 className="display-md m-0">How to play</h1>
        <p className="body m-0 text-ink-muted">
          Seven targets a night. You get 25 seconds for each. The rarer your
          answer, the farther the telescope sees.
        </p>
      </div>

    </GameScreen>
  );
}
