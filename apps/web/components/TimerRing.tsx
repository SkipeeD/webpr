type Props = {
  secondsLeft: number;
  total?: number;
};

/**
 * The target countdown, printed on the logbook card. Static for now: the live version takes the
 * server deadline (see docs/design-system/components/TimerRing).
 */
export function TimerRing({ secondsLeft, total = 25 }: Props) {
  const share = Math.max(0, Math.min(1, secondsLeft / total)) * 100;
  const low = secondsLeft <= 10;
  const ring = low ? "var(--paper-accent)" : "var(--paper-ink)";
  const fill = `color-mix(in srgb, var(--accent) ${low ? 45 : 35}%, transparent)`;

  return (
    <span
      role="timer"
      aria-label={`${secondsLeft} seconds left`}
      className={`num-md inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 ${low ? "text-paper-accent" : "text-paper-ink"}`}
      style={{
        borderColor: ring,
        background: `conic-gradient(${fill} 0 ${share}%, transparent 0)`,
      }}
    >
      {secondsLeft}
    </span>
  );
}
