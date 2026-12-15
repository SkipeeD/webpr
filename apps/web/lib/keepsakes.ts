// Keepsakes (achievements), from the "Keepsakes · achievements" design. The catalogue is static
// content; what each player has kept comes from their record (`GET /api/me/keepsakes`).

export type KeepsakeKind =
  | "spyglass"
  | "refractor"
  | "dome"
  | "lantern"
  | "thermos"
  | "chart"
  | "logbook"
  | "astrolabe"
  | "sextant"
  | "moon"
  | "ringed"
  | "comet"
  | "nebula"
  | "spiral"
  | "quasar"
  | "meteorite"
  | "dish"
  | "pulsar"
  | "golddisc"
  | "whitedwarf"
  | "neutron"
  | "blackhole"
  | "supernova"
  | "merger"
  | "mug"
  | "chair"
  | "calendar"
  | "blanket"
  | "key"
  | "firstlight"
  | "campfire"
  | "alarm"
  | "atlas"
  | "prism";

/** One step of a keepsake that grows: the spyglass becomes a refractor, then a dome. */
export type KeepsakeStep = {
  kind: KeepsakeKind;
  name: string;
  line: string;
  /** Short caption under the step: "7 nights". */
  caption: string;
  how: string;
};

export type Keepsake = {
  /** Stable id, shared with the API. */
  id: string;
  kind: KeepsakeKind;
  name: string;
  /** The line written beside it once kept. */
  line: string;
  /** How to keep it. A keepsake with steps shows the step reached instead. */
  how: string;
  steps?: KeepsakeStep[];
};

export type Shelf = {
  id: string;
  title: string;
  sub: string;
  /** Only shown to players who kept something on it: no outlines for everyone else. */
  hidden?: boolean;
  keepsakes: Keepsake[];
};

export const SHELVES: Shelf[] = [
  {
    id: "kit",
    title: "Your instruments",
    sub: "for keeping at it",
    keepsakes: [
      {
        id: "nights-in-a-row",
        kind: "spyglass",
        name: "Spyglass",
        line: "Three clear nights in a row. A start.",
        how: "Observe 3 nights in a row.",
        steps: [
          {
            kind: "spyglass",
            name: "Spyglass",
            line: "Three clear nights in a row. A start.",
            caption: "3 nights",
            how: "Observe 3 nights in a row.",
          },
          {
            kind: "refractor",
            name: "Refractor",
            line: "Seven clear nights in a row. It shows.",
            caption: "7 nights",
            how: "Observe 7 nights in a row.",
          },
          {
            kind: "dome",
            name: "Observatory dome",
            line: "Thirty nights in a row. The sky is yours.",
            caption: "30 nights",
            how: "Observe 30 nights in a row, and earn the dome.",
          },
        ],
      },
      {
        id: "after-midnight",
        kind: "lantern",
        name: "Red lantern",
        line: "Saves your night vision, mostly.",
        how: "Finish a survey after midnight.",
      },
      {
        id: "came-back",
        kind: "thermos",
        name: "Thermos",
        line: "Still warm at the eyepiece.",
        how: "Come back the night after you missed one.",
      },
      {
        id: "hundred-targets",
        kind: "chart",
        name: "Star chart",
        line: "Folded wrong, like every star chart.",
        how: "Answer 100 targets.",
      },
      {
        id: "shared",
        kind: "logbook",
        name: "Logbook",
        line: "Someone else knows how far you saw.",
        how: "Share a night’s results with a friend.",
      },
      {
        id: "no-miss",
        kind: "astrolabe",
        name: "Astrolabe",
        line: "Seven targets, seven signals.",
        how: "Answer all seven targets in one survey without a miss.",
      },
      {
        id: "quick",
        kind: "sextant",
        name: "Sextant",
        line: "Quick hands, steady eye.",
        how: "Answer all seven targets in under ten seconds each.",
      },
    ],
  },
  {
    id: "sky",
    title: "How far you’ve seen",
    sub: "one for every ring of the survey",
    keepsakes: [
      {
        id: "ring-orbit",
        kind: "moon",
        name: "The Moon",
        line: "The first thing everyone points at.",
        how: "Reach the Orbit ring.",
      },
      {
        id: "ring-solar",
        kind: "ringed",
        name: "Ringed planet",
        line: "You could see the gap in the rings.",
        how: "Reach the Solar system ring.",
      },
      {
        id: "ring-interstellar",
        kind: "comet",
        name: "Comet",
        line: "Passing through, like you.",
        how: "Reach the Interstellar ring.",
      },
      {
        id: "ring-nebula",
        kind: "nebula",
        name: "Nebula",
        line: "Where the new stars are made.",
        how: "Reach the Nebula ring.",
      },
      {
        id: "ring-galaxy",
        kind: "spiral",
        name: "Spiral galaxy",
        line: "Light older than the Earth.",
        how: "Reach the Galaxy ring.",
      },
      {
        id: "ring-redshift",
        kind: "quasar",
        name: "Quasar",
        line: "The edge of the survey. Almost nobody gets here.",
        how: "Reach Redshift, the edge of the survey.",
      },
    ],
  },
  {
    id: "rare",
    title: "Rare signals",
    sub: "for answers nobody else gave",
    keepsakes: [
      {
        id: "only-one",
        kind: "meteorite",
        name: "Meteorite",
        line: "Nobody else said it. You were right.",
        how: "Give a right answer nobody else gave.",
      },
      {
        id: "three-rare",
        kind: "dish",
        name: "Radio dish",
        line: "Three faint signals in one night.",
        how: "Give three rare answers in one survey.",
      },
      {
        id: "rare-run",
        kind: "pulsar",
        name: "Pulsar",
        line: "Regular as clockwork, and just as rare.",
        how: "Give a rare answer seven nights in a row.",
      },
      {
        id: "all-rare",
        kind: "golddisc",
        name: "Gold disc",
        line: "Seven rare answers. Send it into space.",
        how: "Make all seven answers rare in one survey.",
      },
    ],
  },
  {
    id: "life",
    title: "How your star ended",
    sub: "multiplayer",
    keepsakes: [
      {
        id: "end-white-dwarf",
        kind: "whitedwarf",
        name: "White dwarf",
        line: "Small, hot, and not going anywhere.",
        how: "Finish a game as a white dwarf.",
      },
      {
        id: "strip-three",
        kind: "supernova",
        name: "Supernova",
        line: "Three players lost mass. You lost nothing.",
        how: "Go supernova and strip mass from three players.",
      },
      {
        id: "end-neutron",
        kind: "neutron",
        name: "Neutron star",
        line: "A city-sized star, spinning.",
        how: "Finish a game as a neutron star.",
      },
      {
        id: "end-black-hole",
        kind: "blackhole",
        name: "Black hole",
        line: "Nothing gets out. Not even the light.",
        how: "Finish a game above 20 solar masses.",
      },
      {
        id: "won-duel",
        kind: "merger",
        name: "Swallowed whole",
        line: "Two black holes went in. One came out.",
        how: "Win a black hole duel.",
      },
    ],
  },
  {
    id: "small",
    title: "Small wonders",
    sub: "for how you played",
    keepsakes: [
      {
        id: "common-ground",
        kind: "campfire",
        name: "Campfire",
        line: "Everyone was already there.",
        how: "Reach only the Orbit ring on all seven targets in one survey.",
      },
      {
        id: "dawn-watch",
        kind: "alarm",
        name: "Alarm clock",
        line: "Up before the sun, just for this.",
        how: "Finish a survey between 5 and 8 in the morning.",
      },
      {
        id: "double-redshift",
        kind: "prism",
        name: "Prism",
        line: "Two answers from the very edge, in one night.",
        how: "Reach Redshift twice in one survey.",
      },
    ],
  },
  {
    id: "long",
    title: "The long night",
    sub: "for showing up",
    keepsakes: [
      {
        id: "first-night",
        kind: "firstlight",
        name: "First light",
        line: "You looked up. That is all it takes.",
        how: "Finish your first survey.",
      },
      {
        id: "targets-500",
        kind: "atlas",
        name: "Star atlas",
        line: "Five hundred targets, and the margins are full.",
        how: "Answer 500 targets.",
      },
      {
        id: "nights-10",
        kind: "mug",
        name: "Star mug",
        line: "Ten nights. The handle is chipped already.",
        how: "Observe 10 nights in total.",
      },
      {
        id: "nights-50",
        kind: "chair",
        name: "Camp chair",
        line: "Fifty nights. It has the shape of you now.",
        how: "Observe 50 nights in total.",
      },
      {
        id: "nights-100",
        kind: "calendar",
        name: "Calendar",
        line: "A hundred nights, torn off one by one.",
        how: "Observe 100 nights in total.",
      },
      {
        id: "nights-365",
        kind: "blanket",
        name: "Blankets",
        line: "A whole year of nights under the sky.",
        how: "Observe 365 nights in total.",
      },
    ],
  },
  {
    id: "dev",
    title: "Behind the dome",
    sub: "for the people who built the observatory",
    hidden: true,
    keepsakes: [
      {
        id: "dev-key",
        kind: "key",
        name: "Observatory key",
        line: "You were here before the doors opened.",
        how: "Help build Redshift. Given by hand, never earned in play.",
      },
    ],
  },
];

/** What a player has done towards one keepsake. Replace with the API's generated type. */
export type KeepsakeRecord = {
  /** When it was kept. A survey number for the daily game; none for multiplayer. */
  kept?: { date: string; survey?: number; isNew?: boolean };
  /** For a keepsake with steps: the index of the last step reached. */
  step?: number;
  /** How close the player is, when it can be counted. */
  progress?: { value: number; goal: number; text: string };
};

export type PlayerKeepsakes = Record<string, KeepsakeRecord>;

/** A kept keepsake as GET /api/me/keepsakes returns it. Replace with the generated type. */
export type KeptKeepsake = {
  keepsake_id: string;
  step: number;
  /** ISO timestamp. */
  kept_at: string;
  survey: number | null;
  is_new: boolean;
};

const KEPT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/**
 * The player's record from what the API says they kept. Progress towards the rest isn't served
 * yet, so nothing is "nearly there" until it is.
 */
export function recordFrom(kept: KeptKeepsake[]): PlayerKeepsakes {
  return Object.fromEntries(
    kept.map((k) => [
      k.keepsake_id,
      {
        kept: {
          date: KEPT_DATE.format(new Date(k.kept_at)),
          survey: k.survey ?? undefined,
          isNew: k.is_new,
        },
        step: k.step,
      },
    ]),
  );
}

/** A keepsake as the player sees it on the shelf. */
export type ShelfItem = {
  id: string;
  kind: KeepsakeKind;
  name: string;
  kept: boolean;
  isNew: boolean;
  /** "Kept · Survey No. 118 · 7 Nov" or "Not yet kept". */
  kicker: string;
  line: string;
  how: string;
  next?: string;
  steps?: {
    kind: KeepsakeKind;
    caption: string;
    reached: boolean;
    current: boolean;
  }[];
  progress?: { text: string; percent: number };
};

export type ShelfView = Omit<Shelf, "keepsakes"> & {
  items: ShelfItem[];
  keptCount: number;
};

/** The name and line of a keepsake at a step, for "Kept tonight". Null for an unknown id. */
export function keepsakeAt(id: string, step = 0) {
  for (const shelf of SHELVES)
    for (const k of shelf.keepsakes)
      if (k.id === id) {
        const shown = k.steps?.[Math.min(step, k.steps.length - 1)];
        return { name: shown?.name ?? k.name, line: shown?.line ?? k.line };
      }
  return null;
}

/** Whole percent of the way there, 0 to 100. */
export function percent(value: number, goal: number) {
  if (goal <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / goal) * 100)));
}

export function toShelfItem(k: Keepsake, r: KeepsakeRecord = {}): ShelfItem {
  const kept = Boolean(r.kept);
  const steps = k.steps;
  const step = steps && kept ? Math.min(r.step ?? 0, steps.length - 1) : 0;
  const shown = steps?.[step];
  const when = r.kept
    ? r.kept.survey
      ? `Survey No. ${r.kept.survey} · ${r.kept.date}`
      : `Game · ${r.kept.date}`
    : "";
  return {
    id: k.id,
    kind: shown?.kind ?? k.kind,
    name: shown?.name ?? k.name,
    kept,
    isNew: Boolean(r.kept?.isNew),
    kicker: kept ? `Kept · ${when}` : "Not yet kept",
    line: kept ? (shown?.line ?? k.line) : "Still out there somewhere.",
    how: shown?.how ?? k.how,
    next: kept ? steps?.[step + 1]?.how : undefined,
    steps: steps?.map((s, i) => ({
      kind: s.kind,
      caption: s.caption,
      reached: kept && i <= step,
      current: kept && i === step,
    })),
    progress: r.progress && {
      text: r.progress.text,
      percent: percent(r.progress.value, r.progress.goal),
    },
  };
}

export function shelvesFor(record: PlayerKeepsakes): ShelfView[] {
  return SHELVES.map(({ keepsakes, ...shelf }) => {
    const items = keepsakes.map((k) => toShelfItem(k, record[k.id]));
    return { ...shelf, items, keptCount: items.filter((i) => i.kept).length };
  }).filter((shelf) => !shelf.hidden || shelf.keptCount > 0);
}

/** The keepsakes closest to being kept, closest first. */
export function nearlyThere(shelves: ShelfView[], count = 3) {
  return shelves
    .flatMap((s) => s.items)
    .filter((i) => !i.kept && i.progress)
    .sort((a, b) => b.progress!.percent - a.progress!.percent)
    .slice(0, count);
}
