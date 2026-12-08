import type { Metadata } from "next";
import {GameScreen, Overline} from "@/components/GameScreen";
import { StarrySky } from "@/components/scenes/StarrySky";
import {JoinCard} from "@/app/(game)/stargazing/JoinCard";

export const metadata: Metadata = { title: "Register · Redshift" };

export default function ObservatoryEntry() {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-sky-0 text-ink">
      <StarrySky />
      <div className="relative z-10 mx-auto flex min-h-dvh w-115 max-w-[calc(100%-32px)] flex-col justify-center gap-8 py-12">
        <header className="flex flex-col gap-2 text-center">
          Fact
        </header>
      </div>
    </main>
  );
}
