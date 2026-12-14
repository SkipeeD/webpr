// Tonight's survey through FastAPI (services/api/app/game.py). Same origin: /api/* reaches the
// API, and the session cookie (a guest one on the first target) rides along by itself.
// Replace the types with generated ones once packages/api-client is generated.

import { LY_PER_POINT } from "./format";
import type { TierId } from "./tiers";

/** A prompt split for display: "Name a moon of" + "Saturn" in italic accent. */
export type Prompt = { lead: string; emphasis: string };

export type RunResult = {
  position: number;
  prompt: string;
  typed: string;
  answer: string | null;
  tier: TierId | null;
  points: number;
};

export type Today = {
  date: string;
  number: number;
  prompt_count: number;
  run: {
    position: number;
    finished: boolean;
    points: number;
    distance_ly: number;
    results: RunResult[];
  } | null;
};

export type Target = {
  prompt_id: number;
  position: number;
  prompt_count: number;
  text: string;
  category: string;
  deadline_at: string;
  seconds_left: number;
};

export type Scored = {
  position: number;
  /** retry: it didn't land and the target is still open. */
  status: "accepted" | "miss" | "retry";
  tier: TierId | null;
  points: number;
  distance_ly: number;
  answer: string | null;
  reason: "matched" | "late" | "empty" | "unknown" | "ambiguous" | "unsure";
  share: number | null;
  most_common: { answer: string; share: number }[];
  suggestion: string | null;
  /** Keepsakes kept (or grown a step) by finishing the survey with this answer. */
  kept?: KeptKeepsakeStep[];
  total_points: number | null;
  finished: boolean;
};

/** What a reveal and the recap show for one answered target. */
export type SurveyResult = {
  /** What to write in the logbook: the matched answer, or what was typed. */
  answer: string;
  tier: TierId | null;
  points: number;
  /** p̂ when it was scored. */
  share?: number | null;
  mostCommon?: { answer: string; share: number }[];
};

/** The API answered with an error status. */
export class SurveyError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new SurveyError(
      response.status,
      body?.detail ?? `${init?.method ?? "GET"} ${path}: ${response.status}`,
    );
  }
  return response.json();
}

/** Every answer to one target, once the survey is finished. */
export type Chart = {
  position: number;
  prompt: string;
  answers: {
    answer: string;
    share: number;
    tier: TierId;
    points: number;
    yours: boolean;
  }[];
  /** Valid answers in all; `answers` holds the top ones (and always yours). */
  total: number;
};

/** A keepsake id and the step reached, as the API returns them when one is kept. */
export type KeptKeepsakeStep = { keepsake_id: string; step: number };

export type SurveyApi = {
  today(): Promise<Today>;
  next(): Promise<Target>;
  /** `final` when the timer ran out: scored as it is, no second try. */
  answer(promptId: number, text: string, final?: boolean): Promise<Scored>;
  chart(position: number): Promise<Chart>;
  /** Tell the server the result was copied to share: keeps the "shared" keepsake. */
  shared(): Promise<KeptKeepsakeStep[]>;
};

export const surveyApi: SurveyApi = {
  chart: (position) => call(`/api/runs/today/chart/${position}`),
  today: () => call("/api/days/today"),
  shared: () => call("/api/runs/today/shared", { method: "POST" }),
  next: () => call("/api/runs/today/next", { method: "POST" }),
  answer: (promptId, text, final = false) =>
    call("/api/runs/today/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt_id: promptId,
        text,
        final,
        // For the "after midnight" keepsake: the player's clock, in minutes ahead of UTC.
        utc_offset_min: -new Date().getTimezoneOffset(),
      }),
    }),
};

export function fromScored(scored: Scored, typed: string): SurveyResult {
  return {
    answer: scored.answer ?? (typed.trim() || "—"),
    tier: scored.tier,
    points: scored.points,
    share: scored.share,
    mostCommon: scored.most_common,
  };
}

export function fromRun(result: RunResult): SurveyResult {
  return {
    answer: result.answer ?? (result.typed.trim() || "—"),
    tier: result.tier,
    points: result.points,
  };
}

// Words after which the rest of a prompt is its subject: "Name a moon of | Jupiter".
const SPLIT_AFTER = [" of ", " in ", " by ", " from "];
const LEADS = /^(name (?:a|an|the|any) )(.+)$/i;

/** Splits a prompt into its lead and the words to emphasise, for PromptHeading. */
export function toPrompt(text: string): Prompt {
  const clean = text.trim().replace(/[.?!]$/, "");
  const at = Math.max(...SPLIT_AFTER.map((w) => clean.lastIndexOf(w)));
  if (at > 0) {
    const word = SPLIT_AFTER.find((w) => clean.startsWith(w, at))!;
    return {
      lead: clean.slice(0, at + word.length - 1),
      emphasis: clean.slice(at + word.length),
    };
  }
  const lead = LEADS.exec(clean);
  if (lead) return { lead: lead[1].trimEnd(), emphasis: lead[2] };
  const space = clean.lastIndexOf(" ");
  return space > 0
    ? { lead: clean.slice(0, space), emphasis: clean.slice(space + 1) }
    : { lead: "", emphasis: clean };
}

/** "3%", "0.4%", "<0.1%". */
export function formatShare(share: number): string {
  const pct = share * 100;
  if (pct < 0.1) return "<0.1%";
  if (pct < 10) return `${pct.toFixed(1).replace(/\.0$/, "")}%`;
  return `${Math.round(pct)}%`;
}

/** What to tell the player when an answer didn't land and they can try again. */
export function retryNotice(scored: Scored): {
  text: string;
  suggestion: string | null;
} {
  const text =
    scored.reason === "ambiguous"
      ? "Too close to call between two answers. Be more precise."
      : scored.reason === "unsure"
        ? "Not quite written like that."
        : "Didn't land. Try another.";
  return { text, suggestion: scored.suggestion };
}

/** "Sun 13 December". The survey date is a plain date, so it is read and shown as UTC. */
export function formatSurveyDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/** A new survey opens at 00:00 Romanian time, like services/api/app/days.py. */
const SURVEY_TIME_ZONE = "Europe/Bucharest";

const surveyClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: SURVEY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** The Romanian wall clock at `at`, written as if it were UTC, so it can be subtracted. */
function surveyWallTime(at: number) {
  const part = Object.fromEntries(
    surveyClock.formatToParts(at).map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(
    part.year,
    part.month - 1,
    part.day,
    part.hour,
    part.minute,
    part.second,
  );
}

/** Time until the next survey opens at 00:00 Romanian time, as "06:42:10". */
export function untilNextSurvey(now: Date): string {
  const whole = Math.floor(now.getTime() / 1000) * 1000;
  const wall = new Date(surveyWallTime(whole));
  const midnight = Date.UTC(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate() + 1,
  );
  // The offset at that midnight, not now's: the clocks may change in between.
  const next = midnight - (surveyWallTime(midnight) - midnight);
  const s = Math.max(0, Math.floor((next - now.getTime()) / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** The text "Copy result" puts on the clipboard. */
export function shareText(number: number, results: SurveyResult[]): string {
  const points = results.reduce((sum, r) => sum + r.points, 0);
  const bn = ((points * LY_PER_POINT) / 1e9).toFixed(1);
  const marks = results.map((r) => (r.tier ? r.tier[0].toUpperCase() : "·"));
  return `Redshift No. ${number}: ${bn} billion light-years\n${marks.join(" ")}`;
}
