import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { GameScreen, Overline } from "@/components/GameScreen";
import { LogOutButton } from "@/components/auth/LogOutButton";
import { HomeStage } from "@/components/HomeStage";
import { LogbookCard } from "@/components/LogbookCard";
import { ObservatoryScene } from "@/components/scenes/ObservatoryScene";
import { formatLy, TARGETS_PER_SURVEY } from "@/lib/format";
import { getMe, getToday } from "@/lib/me.server";
import { formatSurveyDate } from "@/lib/survey";

const NAV = [
  { href: "/stargazing", label: "Stargazing Online" },
  { href: "/star-log", label: "Star log" },
  { href: "/survey-team", label: "Survey team" },
  { href: "/observatory", label: "Observatory" },
  { href: "/keepsakes", label: "Keepsakes" },
];

export default async function Home() {
  const [me, today] = await Promise.all([getMe(), getToday()]);
  const run = today?.run;

  return (
    <GameScreen>
      <HomeStage>
        <ObservatoryScene
          shootingStars
          label="Seen from just behind: an astronomer in a yellow knitted hat and pink scarf at a long blue telescope on a hill, aimed at one circled star. A small observatory dome glows on the far hill."
        />

        <div className="home-hud absolute top-8 right-4 left-4 flex flex-col gap-4 md:top-[clamp(16px,6vh,48px)] md:right-auto md:left-16 md:max-w-[calc(100%-128px)]">
          <Overline>
            The nightly sky survey
            {today &&
              ` — No. ${today.number} — ${formatSurveyDate(today.date)}`}
          </Overline>
          <h1 className="display-xl wordmark-shadow m-0">Redshift</h1>
          <p className="lede m-0 max-w-115 font-serif">
            Seven targets tonight. The rarer your answer, the farther the
            telescope sees.
          </p>
          <nav
            aria-label="Main"
            className="flex flex-wrap items-center gap-5 pt-2"
          >
            <ButtonLink href="/survey" size="lg" data-begin>
              Begin tonight&apos;s survey
            </ButtonLink>
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="num-sm text-ink underline underline-offset-4 hover:text-accent"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <LogbookCard
          tilt={3}
          tone="info"
          className="num-sm home-hud z-1 absolute right-4 bottom-6 w-75 max-w-[calc(100%-32px)] px-6 pt-5 pb-5 leading-8 md:right-24 md:bottom-[clamp(16px,6vh,56px)]"
        >
          <h2 className="label m-0 text-paper-label">Your logbook</h2>
          {me?.display_name && (
            <p className="hand-md m-0 break-words">{me.display_name}</p>
          )}
          <p className="m-0">
            tonight:{" "}
            <span className="hand-md">
              {!today
                ? "no survey yet"
                : run?.finished
                  ? formatLy(run.points)
                  : run && run.position > 0
                    ? `target ${run.position} of ${TARGETS_PER_SURVEY}`
                    : "not started"}
            </span>
          </p>
          {me ? (
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4">
              {me.display_name ? (
                <Link
                  href="/keepsakes"
                  className="text-paper-accent underline underline-offset-4"
                >
                  Your keepsakes {"->"}
                </Link>
              ) : (
                // Signed in with Google but left before naming their star.
                <Link
                  href="/login?google=new"
                  className="text-paper-accent underline underline-offset-4"
                >
                  Name your star {"->"}
                </Link>
              )}
              <LogOutButton className="num-xs text-paper-ink-muted hover:text-paper-ink" />
            </div>
          ) : (
            <Link
              href="/login"
              className="mt-1 inline-block text-paper-accent underline underline-offset-4"
            >
              Log in to keep it {"->"}
            </Link>
          )}
        </LogbookCard>
        <Link
          href="/privacy"
          className="home-hud num-xs absolute bottom-3 left-4 z-1 text-ink-faint underline underline-offset-4 hover:text-ink md:left-16"
        >
          Privacy policy
        </Link>
      </HomeStage>
    </GameScreen>
  );
}
