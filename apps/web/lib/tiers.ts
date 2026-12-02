import {
  Cloud,
  Moon,
  Orbit,
  Scan,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

export type TierId =
  "orbit" | "solar" | "interstellar" | "nebula" | "galaxy" | "redshift";

export type Tier = {
  id: TierId;
  name: string;
  points: number;
  icon: LucideIcon;
  /** Tailwind classes for the tier on the night sky (dots, fills). */
  sky: string;
  /** Tailwind classes for the tier as a stamp on paper (text + border). */
  paper: string;
};

// Class names are spelled out in full so Tailwind can see them.
export const TIERS: Record<TierId, Tier> = {
  orbit: {
    id: "orbit",
    name: "Orbit",
    points: 10,
    icon: Moon,
    sky: "bg-tier-orbit border-tier-orbit",
    paper: "text-tier-orbit-paper border-tier-orbit-paper",
  },
  solar: {
    id: "solar",
    name: "Solar system",
    points: 25,
    icon: Orbit,
    sky: "bg-tier-solar border-tier-solar",
    paper: "text-tier-solar-paper border-tier-solar-paper",
  },
  interstellar: {
    id: "interstellar",
    name: "Interstellar",
    points: 45,
    icon: Star,
    sky: "bg-tier-interstellar border-tier-interstellar",
    paper: "text-tier-interstellar-paper border-tier-interstellar-paper",
  },
  nebula: {
    id: "nebula",
    name: "Nebula",
    points: 65,
    icon: Cloud,
    sky: "bg-tier-nebula border-tier-nebula",
    paper: "text-tier-nebula-paper border-tier-nebula-paper",
  },
  galaxy: {
    id: "galaxy",
    name: "Galaxy",
    points: 85,
    icon: Sparkles,
    sky: "bg-tier-galaxy border-tier-galaxy",
    paper: "text-tier-galaxy-paper border-tier-galaxy-paper",
  },
  redshift: {
    id: "redshift",
    name: "Redshift",
    points: 100,
    icon: Scan,
    sky: "bg-tier-redshift border-tier-redshift",
    paper: "text-tier-redshift-paper border-tier-redshift-paper",
  },
};
