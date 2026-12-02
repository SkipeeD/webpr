import { Overline } from "@/components/GameScreen";
import { StarrySky } from "@/components/scenes/StarrySky";
import { JoinCard } from "./JoinCard";

/** Start an observatory or join one with its code. The game itself runs at /observatory/[code]. */
export default function ObservatoryEntry() {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-sky-0 text-ink">
      <StarrySky />
      <div className="relative z-10 mx-auto flex min-h-dvh w-115 max-w-[calc(100%-32px)] flex-col justify-center gap-8 py-12">
        <header className="flex flex-col gap-2 text-center">
          <Overline>Multiplayer · up to 8 observers · {6} rounds</Overline>
          <h1 className="display-md m-0">
            Live and die <em className="text-accent">as a star</em>
          </h1>
          <p className="body m-0 text-ink-muted">
            Rare answers add mass. Heavy stars go supernova, and the last black
            hole standing swallows the rest.
          </p>
        </header>
        <JoinCard />
      </div>
      <div className="grain" aria-hidden="true" />
    </main>
  );
}
