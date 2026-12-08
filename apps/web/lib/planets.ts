// The Observatory's content, from the "Planet fun facts · telescope zoom" design.

export type PlanetKind =
  | "mercury"
  | "venus"
  | "earth"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune";

type MoonTone = "grey" | "rock" | "sulfur" | "ice" | "amber" | "rose";

export type Moon = {
  name: string;
  /** Orbit radius and size, in the units of a 400-wide planet view. */
  orbit: number;
  size: number;
  /** Seconds per orbit (not to scale). */
  period: number;
  tone: MoonTone;
  retrograde?: boolean;
};

export type Planet = {
  kind: PlanetKind;
  name: string;
  numeral: string;
  distance: string;
  day: string;
  year: string;
  knownMoons: string;
  tagline: string;
  /** What the drawing shows, for screen readers. */
  appearance: string;
  moons: Moon[];
  facts: string[];
};

const moon = (
  name: string,
  orbit: number,
  size: number,
  period: number,
  tone: MoonTone,
  retrograde = false,
): Moon => ({ name, orbit, size, period, tone, retrograde });

/** Nearest the Sun first. */
export const PLANETS: Planet[] = [
  {
    kind: "mercury",
    name: "Mercury",
    numeral: "I",
    distance: "0.39 AU",
    day: "59 Earth days",
    year: "88 Earth days",
    knownMoons: "0",
    tagline: "Small, fast, and scorched on one side.",
    appearance: "a small grey world pitted with craters, half in shadow",
    moons: [],
    facts: [
      "One sunrise to the next takes 176 Earth days: twice as long as its 88-day year.",
      "Its ground swings from about 430 °C by day to −180 °C at night, because there is almost no air to hold the heat.",
      "Even so, water ice hides in craters near its poles that never see the Sun.",
      "It is the smallest planet, only a little bigger than our Moon.",
      "Its iron core is enormous, filling roughly 85% of the planet’s width.",
    ],
  },
  {
    kind: "venus",
    name: "Venus",
    numeral: "II",
    distance: "0.72 AU",
    day: "243 Earth days",
    year: "225 Earth days",
    knownMoons: "0",
    tagline: "The hottest planet, and it spins the wrong way.",
    appearance: "a pale butter-yellow globe wrapped in thick swirling cloud",
    moons: [],
    facts: [
      "It turns so slowly that one rotation takes longer than its whole year.",
      "It spins backwards, so on Venus the Sun rises in the west.",
      "At about 465 °C it is hotter than Mercury: hot enough to melt lead.",
      "Its air presses down about 90 times harder than ours, like being 900 m under the sea.",
      "After the Moon, it is the brightest natural object in our night sky.",
    ],
  },
  {
    kind: "earth",
    name: "Earth",
    numeral: "III",
    distance: "1 AU",
    day: "23 h 56 min",
    year: "365.25 days",
    knownMoons: "1",
    tagline: "The only place we know of with observers.",
    appearance:
      "blue oceans, green and tan continents, drifting cloud and a thin blue rim of air",
    moons: [moon("Moon", 250, 18, 24, "grey")],
    facts: [
      "Earth is the densest planet in the Solar System.",
      "The Moon drifts about 3.8 cm farther away every year, roughly as fast as your fingernails grow.",
      "Our days are slowly lengthening, by about 1.7 milliseconds a century, as the Moon’s tides brake Earth’s spin.",
      "About 71% of its surface is covered in water.",
      "It is the only planet whose English name doesn’t come from a god.",
    ],
  },
  {
    kind: "mars",
    name: "Mars",
    numeral: "IV",
    distance: "1.52 AU",
    day: "24 h 37 min",
    year: "687 Earth days",
    knownMoons: "2",
    tagline: "A rusty desert with blue sunsets.",
    appearance: "a rust-red world with darker dusty plains",
    moons: [
      moon("Phobos", 215, 7, 5, "rock"),
      moon("Deimos", 265, 6, 14, "rock"),
    ],
    facts: [
      "Its red colour is rust: iron-oxide dust covers the whole planet.",
      "Olympus Mons rises about 22 km, roughly two and a half times the height of Everest.",
      "Sunsets there glow blue, because the fine dust scatters blue light toward the setting Sun.",
      "Its moons are tiny: Phobos is only about 22 km across.",
      "Dust storms can grow until they wrap the entire planet for weeks.",
    ],
  },
  {
    kind: "jupiter",
    name: "Jupiter",
    numeral: "V",
    distance: "5.2 AU",
    day: "9 h 56 min",
    year: "11.9 Earth years",
    knownMoons: "95+",
    tagline: "Big enough to outweigh every other planet, twice over.",
    appearance:
      "a giant banded in cream, tan and brown, with its Great Red Spot",
    moons: [
      moon("Io", 225, 11, 7, "sulfur"),
      moon("Europa", 255, 10, 12, "ice"),
      moon("Ganymede", 295, 14, 20, "rock"),
      moon("Callisto", 340, 13, 34, "rock"),
    ],
    facts: [
      "It is more than twice as massive as all the other planets combined.",
      "The Great Red Spot is a storm wider than Earth that has raged for at least 150 years.",
      "It spins faster than any other planet: a full day lasts under 10 hours.",
      "Its moon Ganymede is the largest moon in the Solar System, bigger than the planet Mercury.",
      "It has rings too, faint ones made mostly of dust.",
    ],
  },
  {
    kind: "saturn",
    name: "Saturn",
    numeral: "VI",
    distance: "9.5 AU",
    day: "10 h 33 min",
    year: "29.4 Earth years",
    knownMoons: "145+",
    tagline: "Light enough to float, ringed in ice.",
    appearance: "a pale gold banded globe inside wide, tilted rings",
    moons: [
      moon("Enceladus", 215, 6, 6, "ice"),
      moon("Rhea", 255, 8, 13, "grey"),
      moon("Titan", 310, 15, 26, "amber"),
    ],
    facts: [
      "Its average density is lower than water’s, so in a big enough ocean it would float.",
      "Its rings stretch hundreds of thousands of kilometres across, yet are mostly only tens of metres thick.",
      "Its moon Titan has rain, rivers and lakes, but of liquid methane, not water.",
      "Its moon Enceladus sprays jets of icy water into space from an ocean under its crust.",
      "A six-sided jet stream, the hexagon, circles its north pole.",
    ],
  },
  {
    kind: "uranus",
    name: "Uranus",
    numeral: "VII",
    distance: "19.2 AU",
    day: "17 h 14 min",
    year: "84 Earth years",
    knownMoons: "27+",
    tagline: "The planet that rolls around the Sun on its side.",
    appearance: "a smooth pale cyan globe with a faint, almost upright ring",
    moons: [
      moon("Miranda", 200, 6, 6, "grey"),
      moon("Ariel", 230, 8, 9, "grey"),
      moon("Titania", 268, 9, 15, "grey"),
      moon("Oberon", 305, 9, 22, "grey"),
    ],
    facts: [
      "Its axis is tipped about 98°, so it rolls along its orbit like a ball.",
      "Each pole gets around 42 years of sunlight, then 42 years of darkness.",
      "It was the first planet discovered with a telescope, by William Herschel in 1781.",
      "It has the coldest atmosphere of any planet, down to about −224 °C.",
      "Its blue-green colour comes from methane, which soaks up red light.",
    ],
  },
  {
    kind: "neptune",
    name: "Neptune",
    numeral: "VIII",
    distance: "30.1 AU",
    day: "16 h 6 min",
    year: "165 Earth years",
    knownMoons: "14+",
    tagline: "Found with mathematics before anyone saw it.",
    appearance: "a deep blue globe with a dark storm and streaks of high cloud",
    moons: [moon("Triton", 255, 12, 16, "rose", true)],
    facts: [
      "Its position was predicted from the way it tugged on Uranus, then it was spotted in 1846 almost exactly where the maths said.",
      "Its winds are the fastest in the Solar System, reaching about 2,100 km/h.",
      "One Neptune year lasts 165 Earth years: it finished its first full orbit since its discovery in 2011.",
      "Its largest moon, Triton, orbits backwards, against the planet’s spin.",
      "It gives off more than twice as much heat as it receives from the Sun.",
    ],
  },
];
