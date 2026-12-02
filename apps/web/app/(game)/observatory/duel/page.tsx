import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { DUEL } from "@/lib/multiplayer-sample";

export default function ObservatoryDuel() {
  return (
    <ObservatoryScreen
      overline="Black hole duel — sudden death — 8 s"
      title={["Name a moon of", "Jupiter"]}
      sub="the rarer answer swallows the other and takes its mass"
      players={DUEL}
      rings="duel"
    />
  );
}
