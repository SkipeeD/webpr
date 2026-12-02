import { ButtonLink } from "@/components/Button";
import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { REMNANTS, ROOM } from "@/lib/multiplayer-sample";

export default function ObservatoryRemnants() {
  return (
    <ObservatoryScreen
      overline={`Observatory ${ROOM.code} — remnants`}
      title={["Two", "black holes", "formed"]}
      sub="only one can stay · you and Mira duel for the sky"
      players={REMNANTS}
    >
      <div className="relative z-10 flex justify-center px-4 pb-10 md:absolute md:bottom-8 md:left-1/2 md:-translate-x-1/2 md:p-0">
        <ButtonLink href="/observatory/duel">To the duel →</ButtonLink>
      </div>
    </ObservatoryScreen>
  );
}
