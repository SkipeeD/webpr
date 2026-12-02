import type { TierId } from "./tiers";

// Static sample data for the screens until they are wired to the API.
// Replace with generated types from packages/api-client.

export type Prompt = { lead: string; emphasis: string };

export type SampleResult = {
  answer: string;
  tier: TierId | null;
  points: number;
};

export const SURVEY = {
  number: 142,
  dateLabel: "Tue 1 December",
  nightsObserved: 12,
  cloudyNights: 1,
  farthestPoints: 490,
  secondsPerTarget: 25,
};

export const PROMPTS: Prompt[] = [
  { lead: "Name a country in", emphasis: "South America" },
  { lead: "Name a moon of", emphasis: "Saturn" },
  { lead: "Name a chess", emphasis: "opening" },
  { lead: "Name a bone in the", emphasis: "human body" },
  { lead: "Name a capital city in", emphasis: "Africa" },
  { lead: "Name a play by", emphasis: "Shakespeare" },
  { lead: "Name a part of a", emphasis: "fern" },
];

export const RESULTS: SampleResult[] = [
  { answer: "Brazil", tier: "orbit", points: 10 },
  { answer: "Enceladus", tier: "interstellar", points: 45 },
  { answer: "Caro-Kann", tier: "nebula", points: 65 },
  { answer: "Hyoid", tier: "galaxy", points: 85 },
  { answer: "Timbuktu", tier: null, points: 0 },
  { answer: "Twelfth Night", tier: "solar", points: 25 },
  { answer: "Sporange", tier: "redshift", points: 100 },
];

export const REVEAL = {
  target: 4,
  share: "3%",
  mostCommon: "femur 34% · skull 21%",
};
