import { AutoAdvance } from "@/components/AutoAdvance";
import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { REVEAL } from "@/lib/multiplayer-sample";

export default function ObservatoryReveal() {
  return (
    <ObservatoryScreen
      overline="Round 6 of 6 — answers in"
      title={["Your supergiant", "reaches critical"]}
      players={REVEAL}
    >
      <AutoAdvance
        href="/observatory/supernova"
        delayMs={4000}
        motion={false}
        anyKey
      />
      <div className="relative z-10 px-4 pb-10 md:absolute md:bottom-7 md:left-1/2 md:w-190 md:-translate-x-1/2 md:p-0">
        <div className="num-sm shadow-paper flex flex-wrap justify-between gap-x-6 gap-y-2 border border-sky-1 bg-paper px-6 py-3.5 text-paper-ink">
          <span>
            <strong className="font-medium text-paper-accent">Rarest</strong> ·
            Hyoid, only you
          </span>
          <span>
            <strong className="font-medium text-paper-label">
              In the blast
            </strong>{" "}
            · Femur ×2 (equal), Skull · −2 M☉ each
          </span>
        </div>
      </div>
    </ObservatoryScreen>
  );
}
