"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { LogbookCard } from "@/components/LogbookCard";
import type { ShelfItem, ShelfView } from "@/lib/keepsakes";
import { KeepsakeArt } from "./KeepsakeArt";

type Align = "start" | "center" | "end";

const CARD_WIDTH = 350;
/** More keepsakes than this and a shelf needs the full width. */
const WIDE_SHELF = 6;
const EDGE = 16;

const SHELF_LIP =
  "border-b-3 border-paper-ink shadow-[0_5px_0_var(--keepsake-shelf)]";

/** The keepsake shelves. Pick one to read its page from the logbook; only one is open at a time. */
export function KeepsakeShelves({
  shelves,
  near,
}: {
  shelves: ShelfView[];
  near: ShelfItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  // Keepsakes opened since the page came in: their tag is gone at once, before the server's
  // answer. A fresh page (the server's word) starts the list again.
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [served, setServed] = useState(shelves);
  if (served !== shelves) {
    setServed(shelves);
    setSeen(new Set());
  }
  const stale = useRef(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const openSlot = useRef<HTMLDivElement>(null);

  const toggle = (key: string) => setOpen((o) => (o === key ? null : key));

  /** Pressing a new keepsake takes its tag off, and tells the server so it stays off. */
  function markSeen(item: ShelfItem) {
    if (!item.isNew || seen.has(item.id)) return;
    setSeen((s) => new Set(s).add(item.id));
    fetch(`/api/me/keepsakes/${encodeURIComponent(item.id)}/seen`, {
      method: "POST",
    })
      .then((r) => {
        // The page re-renders from the server only once the keepsake's page is shut: doing it
        // while the page opens shook the whole screen.
        if (r.ok) stale.current = true;
      })
      .catch(() => {});
  }

  function close() {
    if (open) buttons.current.get(open)?.focus();
    setOpen(null);
  }

  // Once no page is open (or on leaving), fetch the server's word on what is still new.
  useEffect(() => {
    if (open === null && stale.current) {
      stale.current = false;
      router.refresh();
    }
  }, [open, router]);
  useEffect(
    () => () => {
      if (stale.current) router.refresh();
    },
    [router],
  );

  // Escape or a click anywhere else puts the page back.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      buttons.current.get(open)?.focus();
      setOpen(null);
    };
    const onPointer = (e: PointerEvent) => {
      if (!openSlot.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const slot = (key: string, item: ShelfItem, align: Align | "auto") => (
    <Slot
      key={key}
      item={{ ...item, isNew: item.isNew && !seen.has(item.id) }}
      open={open === key}
      align={align}
      cardRef={open === key ? openSlot : undefined}
      buttonRef={(el) => {
        if (el) buttons.current.set(key, el);
        else buttons.current.delete(key);
      }}
      onToggle={() => {
        toggle(key);
        markSeen(item);
      }}
      onClose={close}
    />
  );

  return (
    <>
      {near.length > 0 && (
        <section aria-labelledby="h-near" className="flex flex-col gap-2.5">
          <h2 id="h-near" className="m-0 font-serif text-2xl font-normal">
            Nearly there
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-10 gap-y-4">
            {near.map((item) => (
              <div key={item.id} className="flex flex-col gap-1.5">
                <div className={`relative flex justify-center ${SHELF_LIP}`}>
                  {slot(`near:${item.id}`, item, "center")}
                </div>
                <div className="flex flex-col items-center gap-1.5 pt-2">
                  <ProgressLine percent={item.progress!.percent} />
                  <span className="num-sm text-center">
                    {item.progress!.text}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Short shelves pair up on a wide screen; a long one takes the whole width. */}
      <div className="grid gap-x-10 gap-y-7 lg:grid-cols-2">
        {shelves.map((shelf) => (
          <section
            key={shelf.id}
            aria-labelledby={`h-${shelf.id}`}
            className={`flex flex-col gap-2 ${shelf.items.length > WIDE_SHELF ? "lg:col-span-2" : ""}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h2
                  id={`h-${shelf.id}`}
                  className="m-0 font-serif text-2xl font-normal"
                >
                  {shelf.title}
                </h2>
                <span className="font-serif text-lg text-paper-ink-muted italic">
                  {shelf.sub}
                </span>
              </div>
              {!shelf.hidden && (
                <span className="num-sm text-paper-ink-muted">
                  {shelf.keptCount} of {shelf.items.length}
                </span>
              )}
            </div>
            <div
              className={`flex flex-wrap items-end gap-x-4 gap-y-1 px-3 ${SHELF_LIP}`}
            >
              {shelf.items.map((item) => slot(item.id, item, "auto"))}
            </div>
          </section>
        ))}
      </div>

      {/* A page opens below its slot and may hang past the last shelf. Without room for it the
          paper ends early and the sky shows through, so the page grows while one is open. */}
      {open !== null && <div aria-hidden="true" className="h-80 flex-none" />}
    </>
  );
}

function Slot({
  item,
  open,
  align,
  cardRef,
  buttonRef,
  onToggle,
  onClose,
}: {
  item: ShelfItem;
  open: boolean;
  align: Align | "auto";
  cardRef?: Ref<HTMLDivElement>;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onToggle: () => void;
  onClose: () => void;
}) {
  const self = useRef<HTMLButtonElement>(null);
  const [side, setSide] = useState<Align>(align === "auto" ? "start" : align);
  const cardId = `keepsake-${item.id}`;

  // Open the page towards whichever side has room for it.
  useLayoutEffect(() => {
    if (!open || align !== "auto" || !self.current) return;
    const { left, right } = self.current.getBoundingClientRect();
    const roomRight = window.innerWidth - left - EDGE;
    setSide(roomRight >= CARD_WIDTH || right < CARD_WIDTH ? "start" : "end");
  }, [open, align]);

  const status = item.kept ? "kept" : "not yet kept";
  const label = `${item.name}, ${status}${item.isNew ? ", new" : ""}${!item.kept && item.progress ? `. ${item.progress.text}` : ""}`;

  return (
    <div className="relative" ref={cardRef}>
      <button
        ref={(el) => {
          self.current = el;
          buttonRef(el);
        }}
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? cardId : undefined}
        aria-label={label}
        className={`keepsake-pick relative block size-16 cursor-pointer rounded-sm border-2 bg-transparent p-1 ${open ? "border-dashed border-accent" : "border-transparent"}`}
      >
        <KeepsakeArt kind={item.kind} kept={item.kept} decorative />
      </button>
      {item.isNew && (
        <span
          aria-hidden="true"
          className="num-xs pointer-events-none absolute -top-1.5 -right-3 inline-flex h-5 rotate-8 items-center rounded-full border-[1.5px] border-paper-ink bg-accent px-2 font-medium text-on-accent"
        >
          new
        </span>
      )}
      {open && (
        <KeepsakePage id={cardId} item={item} side={side} onClose={onClose} />
      )}
    </div>
  );
}

const PLACE: Record<Align, { card: string; notch: string }> = {
  start: { card: "-left-2", notch: "left-11" },
  center: { card: "left-1/2 -translate-x-1/2", notch: "left-1/2 -ml-2" },
  end: { card: "-right-2", notch: "right-11" },
};

/** The page from the logbook about one keepsake, hanging under it on the shelf. */
function KeepsakePage({
  id,
  item,
  side,
  onClose,
}: {
  id: string;
  item: ShelfItem;
  side: Align;
  onClose: () => void;
}) {
  const place = PLACE[side];
  return (
    <div
      className={`keepsake-pop absolute top-[calc(100%+14px)] z-20 w-87.5 max-w-[calc(100vw-32px)] ${place.card}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -top-2.25 size-4 rotate-45 border-t-2 border-l-2 border-paper-ink bg-paper ${place.notch}`}
      />
      <LogbookCard
        as="section"
        id={id}
        aria-label={item.name}
        tilt={0}
        // A kept page links to its night; the others only inform.
        tone={item.kept ? "action" : "info"}
        className="flex flex-col gap-3 border-2 border-paper-ink px-6 pt-5.5 pb-5 [--rule:30px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label m-0 text-paper-label">
              {item.kept || !item.progress ? item.kicker : "Nearly there"}
            </p>
            <h3 className="title m-0 pt-1">{item.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-2.5 -mr-3 size-11 flex-none cursor-pointer border-0 bg-transparent text-2xl text-paper-ink"
          >
            ×
          </button>
        </div>
        <p className="m-0 font-serif text-xl text-paper-ink-muted italic">
          {item.line}
        </p>

        {item.steps && (
          <ol className="m-0 flex list-none gap-3.5 border-t border-paper-ink/30 p-0 pt-3">
            {item.steps.map((s) => (
              <li
                key={s.kind}
                className={`flex flex-col items-center gap-1 border-b-3 pb-1 ${s.current ? "border-accent" : "border-transparent"}`}
              >
                <span className="block size-13">
                  <KeepsakeArt kind={s.kind} kept={s.reached} />
                </span>
                <span className="num-xs text-paper-ink-muted">{s.caption}</span>
              </li>
            ))}
          </ol>
        )}

        <p className="num-sm m-0 border-t border-paper-ink/30 pt-3">
          <span aria-hidden="true">{item.kept ? "✓" : "○"} </span>
          {item.how}
        </p>
        {item.next && <p className="num-sm m-0">Next: {item.next}</p>}

        {!item.kept && item.progress && (
          <div className="flex flex-col gap-1.5">
            <div
              aria-hidden="true"
              className="relative h-1.5 overflow-hidden rounded-full border-[1.5px] border-paper-ink bg-(--keepsake-cream)"
            >
              <span
                className="absolute inset-y-0 left-0 bg-accent"
                style={{ width: `${item.progress.percent}%` }}
              />
            </div>
            <span className="num-xs text-paper-ink-muted">
              {item.progress.text}
            </span>
          </div>
        )}

        {item.kept && (
          <Link
            href="/star-log"
            className="num-sm self-start text-paper-ink underline underline-offset-4 hover:text-paper-accent"
          >
            See that night ▸
          </Link>
        )}
      </LogbookCard>
    </div>
  );
}

/** A thin rule with a marker at how far along the player is. */
function ProgressLine({ percent }: { percent: number }) {
  return (
    <div
      aria-hidden="true"
      className="relative h-0.5 w-full max-w-60 bg-paper-ink/25"
    >
      <span
        className="absolute -top-px left-0 h-1 bg-accent"
        style={{ width: `${percent}%` }}
      />
      <span
        className="absolute -top-1.25 -ml-1.5 box-border size-3 rounded-full border-2 border-paper-ink bg-paper"
        style={{ left: `${percent}%` }}
      />
    </div>
  );
}
