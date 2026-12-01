const tiers = [
  ["Orbit", "bg-tier-orbit"],
  ["Solar system", "bg-tier-solar"],
  ["Interstellar", "bg-tier-interstellar"],
  ["Nebula", "bg-tier-nebula"],
  ["Galaxy", "bg-tier-galaxy"],
  ["Redshift", "bg-tier-redshift"],
] as const;

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col justify-end gap-4 p-16">
      <p className="label text-ink-faint">Tonight&apos;s survey</p>
      <h1 className="display-xl">Redshift</h1>
      <p className="text-ink-muted">Rare answers travel farther.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tiers.map(([name, dot]) => (
          <span key={name} className="inline-flex items-center gap-2 rounded-sm bg-sky-2 px-3 py-1 text-sm font-semibold">
            <span className={`size-2.5 rounded-full ${dot}`} />
            {name}
          </span>
        ))}
      </div>
      <p className="num-xl">8.4 billion ly</p>
      <button className="mt-4 w-fit rounded-md bg-accent px-5 py-3 font-semibold text-on-accent hover:bg-accent-strong focus-visible:shadow-focus focus-visible:outline-none">
        Start survey
      </button>
    </main>
  );
}
