import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { ROOM, ROUND } from "@/lib/multiplayer-sample";
import { RoundAnswer } from "./RoundAnswer";

export default function ObservatoryRound() {
  const logged = ROUND.filter((p) => !p.typing).length;
  return (
    <ObservatoryScreen
      overline={`Observatory ${ROOM.code} — round 6 of ${ROOM.rounds} — the supernova round`}
      title={["Name a bone in the", "human body"]}
      players={ROUND}
    >
      <div className="relative z-10 flex justify-end px-4 pb-10 md:absolute md:right-10 md:bottom-9 md:p-0">
        <RoundAnswer status={`${logged} of ${ROUND.length} logged`} />
      </div>
    </ObservatoryScreen>
  );
}
