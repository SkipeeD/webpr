import type { Metadata } from "next";
import Link from "next/link";
import { KeepsakeShelves } from "@/components/keepsakes/KeepsakeShelves";
import { nearlyThere, recordFrom, shelvesFor } from "@/lib/keepsakes";
import { getMe, getMyKeepsakes, getToday } from "@/lib/me.server";

export const metadata: Metadata = { title: "Keepsakes · Redshift" };

export default async function Keepsakes() {
  const [me, mine, today] = await Promise.all([
    getMe(),
    getMyKeepsakes(),
    getToday(),
  ]);
  const shelves = shelvesFor(recordFrom(mine ?? []));
  // The dev shelf is a bonus for the team: it never counts towards the collection.
  const items = shelves.filter((s) => !s.hidden).flatMap((s) => s.items);
  const kept = items.filter((i) => i.kept).length;
  const fresh = items.filter((i) => i.isNew).length;

  return (
    <main className="keepsakes relative min-h-dvh bg-paper px-4 pt-5 pb-16 text-paper-ink md:px-12">
      <div className="mx-auto flex max-w-280 flex-col gap-7">
        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap justify-between gap-3">
            <Link
              href="/"
              className="num-sm text-paper-ink underline underline-offset-4 hover:text-paper-accent"
            >
              ← Tonight&apos;s survey
            </Link>
            <span className="label text-paper-ink-muted">
              The nightly sky survey{today && ` — No. ${today.number}`}
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 border-b-3 border-double border-paper-ink pb-3">
            <div>
              <h1 className="display-lg m-0 [text-shadow:4px_4px_0_var(--accent)]">
                Keepsakes
              </h1>
              <p className="m-0 pt-2 font-serif text-xl">
                Things you brought back from the dark.
              </p>
              {!me ? (
                <Link
                  href="/login"
                  className="num-sm mt-2 inline-block text-paper-accent underline underline-offset-4"
                >
                  Log in to keep them {"->"}
                </Link>
              ) : kept === 0 ? (
                <p className="num-sm m-0 mt-2 text-paper-ink-muted">
                  Nothing kept yet. Every outline below is still out there.
                </p>
              ) : null}
            </div>
            <div className="num-sm flex items-center gap-4">
              <span>
                <b className="title font-normal">{kept}</b> of {items.length}{" "}
                kept
              </span>
              {fresh > 0 && (
                <span className="inline-flex h-6.5 -rotate-4 items-center rounded-full bg-accent px-3 font-medium text-on-accent">
                  {fresh} new
                </span>
              )}
            </div>
          </div>
        </header>

        <KeepsakeShelves shelves={shelves} near={nearlyThere(shelves)} />
      </div>
    </main>
  );
}
