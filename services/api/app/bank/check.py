"""Check the prompt bank against Wikidata: which variants build, and how long the bank lasts.

    python -m app.bank.check                      # every variant (a few minutes)
    python -m app.bank.check --only rivers-in,dog-breeds
    python -m app.bank.check --results r.json     # keep results; rerun only re-checks the rest

Read-only: queries Wikidata, never touches the database. A variant passes when it builds at
least `min_answers` answers, as the seed script requires.
"""

import argparse
import asyncio
import json
from collections import defaultdict
from pathlib import Path

import httpx
import yaml

from app.bank.build import build_answers
from app.bank.schedule import DAY_MIX, TEMPLATE_GAP, VARIANT_COOLDOWN
from app.bank.templates import BANK_PATH, Variant, load_bank
from app.bank.wikidata import fetch_items, user_agent
from app.settings import get_settings

QUERY_PAUSE_S = 1.0
# Wikidata's query service allows 5 parallel queries per client; stay under it.
PARALLEL = 4
ENTITIES = "https://www.wikidata.org/w/api.php"


def capacity(passing: dict[str, int], groups: dict[str, str]) -> dict[str, int]:
    """Prompts a group can supply per cooldown window.

    A variant can be used once per cooldown, and a template at most once per gap, so a
    template supplies min(passing variants, cooldown / gap) prompts per window.
    """
    per_template = VARIANT_COOLDOWN // TEMPLATE_GAP
    out: dict[str, int] = defaultdict(int)
    for base, count in passing.items():
        out[groups[base]] += min(count, per_template)
    return dict(out)


async def param_labels(client: httpx.AsyncClient, contact: str) -> None:
    """Print params whose Wikidata label doesn't match the name in the template: a wrong QID."""
    pairs = [
        (t["id"], p["name"], p["qid"])
        for t in yaml.safe_load(BANK_PATH.read_text())
        for p in t.get("params") or []
    ]
    labels: dict[str, str] = {}
    qids = sorted({q for *_, q in pairs})
    for i in range(0, len(qids), 50):
        r = await client.get(
            ENTITIES,
            params={
                "action": "wbgetentities",
                "ids": "|".join(qids[i : i + 50]),
                "props": "labels",
                "languages": "en",
                "format": "json",
            },
            headers={"User-Agent": user_agent(contact)},
            timeout=30,
        )
        r.raise_for_status()
        for qid, entity in r.json()["entities"].items():
            labels[qid] = entity.get("labels", {}).get("en", {}).get("value", "?")
    for base, name, qid in pairs:
        label = labels.get(qid, "?")
        words = {w.strip(",.()").lower() for w in name.split()} - {
            "the",
            "a",
            "of",
            "or",
            "and",
        }
        if not words & {w.strip(",.()").lower() for w in label.split()}:
            print(f"  check label  {base}:{qid}  '{name}' is '{label}' on Wikidata")


async def check(variant: Variant, client: httpx.AsyncClient, contact: str) -> dict:
    try:
        items = await fetch_items(client, variant.body, variant.min_sitelinks, contact)
    except httpx.HTTPError as error:
        return {
            "ok": False,
            "count": 0,
            "note": f"Wikidata error ({type(error).__name__})",
        }
    answers = build_answers(items)
    top = ", ".join(a.canonical for a in answers[:6])
    return {
        "ok": len(answers) >= variant.min_answers,
        "count": len(answers),
        "note": top,
    }


async def main(only: set[str] | None, results_path: Path | None) -> None:
    contact = get_settings().wikimedia_contact
    if not contact:
        raise SystemExit("Set API_WIKIMEDIA_CONTACT in services/api/.env first.")
    bank = load_bank()
    results: dict[str, dict] = {}
    if results_path and results_path.exists():
        results = json.loads(results_path.read_text())

    async with httpx.AsyncClient() as client:
        await param_labels(client, contact)
        todo = [
            v
            for v in bank
            if (not only or v.base_id in only) and (only or v.variant_id not in results)
        ]
        print(f"Checking {len(todo)} variants, {PARALLEL} at a time…", flush=True)
        slots = asyncio.Semaphore(PARALLEL)

        async def one(v: Variant) -> None:
            async with slots:
                r = await check(v, client, contact)
                await asyncio.sleep(QUERY_PAUSE_S)
            results[v.variant_id] = r
            mark = "ok  " if r["ok"] else "FAIL"
            print(f"  {mark} {r['count']:4}  {v.text}  ({r['note']})", flush=True)
            if results_path:
                results_path.write_text(json.dumps(results, indent=1))

        await asyncio.gather(*(one(v) for v in todo))

    groups = {v.base_id: v.group for v in bank}
    passing: dict[str, int] = defaultdict(int)
    for v in bank:
        if results.get(v.variant_id, {}).get("ok"):
            passing[v.base_id] += 1
    have = capacity(passing, groups)
    days = VARIANT_COOLDOWN.days
    print(f"\nPer {days} days (a variant repeats after {days} days):")
    for group, quota in DAY_MIX.items():
        need = quota * days
        print(f"  {group:8} {have.get(group, 0):4} prompts available, {need} needed")
    unchecked = [v.variant_id for v in bank if v.variant_id not in results]
    if unchecked:
        print(f"  ({len(unchecked)} variants not checked yet)")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--only", help="comma-separated template ids")
    parser.add_argument("--results", type=Path, help="JSON file to keep results in")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(main(set(args.only.split(",")) if args.only else None, args.results))
