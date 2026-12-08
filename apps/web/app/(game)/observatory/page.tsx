import type { Metadata } from "next";
import { PlanetPlates } from "@/components/planets/PlanetPlates";
import { StarrySky } from "@/components/scenes/StarrySky";

export const metadata: Metadata = { title: "Observatory · Redshift" };

export default function Observatory() {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-sky-0 text-ink">
      <StarrySky />
      <PlanetPlates />
    </main>
  );
}
