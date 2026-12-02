import { Button, ButtonLink } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";
import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { LOBBY, ROOM } from "@/lib/multiplayer-sample";

export default function ObservatoryLobby() {
  const ready = LOBBY.filter((p) => !p.typing).length;
  return (
    <ObservatoryScreen
      overline={`Observatory ${ROOM.code} — ${ready} of ${LOBBY.length} ready — ${ROOM.rounds} rounds`}
      title={["Every star begins as", "a cloud"]}
      players={LOBBY}
    >
      <div className="relative z-10 px-4 pb-10 md:absolute md:bottom-9 md:left-10 md:p-0">
        <LogbookCard
          tilt={-1.5}
          className="flex w-85 max-w-full flex-col gap-1.5 px-6 pt-5 pb-5 [--rule:36px]"
        >
          <p className="label m-0 text-paper-label">Observatory code</p>
          <p className="m-0 font-serif text-[56px] leading-[56px] tracking-[0.08em]">
            {ROOM.code}
          </p>
          <p className="num-xs m-0 leading-9 text-paper-ink-muted">
            your signature: {ROOM.signature}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href="/observatory/round" surface="paper">
              Begin observing →
            </ButtonLink>
            <Button surface="paper" variant="secondary">
              Copy invite
            </Button>
          </div>
        </LogbookCard>
      </div>
    </ObservatoryScreen>
  );
}
