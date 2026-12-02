import { AutoAdvance } from "@/components/AutoAdvance";
import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { SUPERNOVA } from "@/lib/multiplayer-sample";

export default function ObservatorySupernova() {
  return (
    <ObservatoryScreen
      overline="Round 6 — core collapse"
      title={["", "Hyoid", "goes supernova"]}
      sub="the rarest blast strips 2 M☉ from every Orbit answer · Mira goes supernova too"
      players={SUPERNOVA}
      rings="supernova"
      glow="supernova"
    >
      <AutoAdvance
        href="/observatory/remnants"
        delayMs={4000}
        motion={false}
        anyKey
      />
    </ObservatoryScreen>
  );
}
