"""Load the prompt bank (templates.yaml) and expand fill-in-the-blank templates into variants.

A template with `params` becomes one variant per value: "Name a moon of {name}" with Jupiter,
Saturn and Uranus gives three prompts. `{name}` fills the text and `{qid}` fills the query.
"""

from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import yaml

BANK_PATH = Path(__file__).with_name("templates.yaml")
# Fewer valid answers than this and the rarity tiers can't fill (2-scoring.md: "too small").
DEFAULT_MIN_ANSWERS = 12

Group = Literal["science", "general"]


@dataclass(frozen=True)
class Variant:
    variant_id: str  # stored in prompts.template_id; the 30-day cooldown is per variant
    base_id: str  # the template it came from; variants of one template are spaced apart
    group: Group
    category: str
    text: str
    body: str
    min_sitelinks: int
    min_answers: int


def load_bank(path: Path = BANK_PATH) -> list[Variant]:
    templates = yaml.safe_load(path.read_text())
    variants: list[Variant] = []
    seen: set[str] = set()
    for t in templates:
        if t["group"] not in ("science", "general"):
            raise ValueError(f"{t['id']}: group must be science or general")
        params = t.get("params") or [None]
        for param in params:
            if param is None:
                variant_id, text, body = t["id"], t["text"], t["body"]
            else:
                variant_id = f"{t['id']}:{param['qid']}"
                text = t["text"].format(name=param["name"])
                body = t["body"].replace("{qid}", param["qid"])
            if variant_id in seen:
                raise ValueError(f"duplicate variant id {variant_id}")
            seen.add(variant_id)
            variants.append(
                Variant(
                    variant_id=variant_id,
                    base_id=t["id"],
                    group=t["group"],
                    category=t["category"],
                    text=text,
                    body=body,
                    min_sitelinks=t["min_sitelinks"],
                    min_answers=t.get("min_answers", DEFAULT_MIN_ANSWERS),
                )
            )
    return variants
