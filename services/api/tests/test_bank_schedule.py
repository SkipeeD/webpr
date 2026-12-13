import random
from datetime import date
from pathlib import Path

import pytest

from app.bank.schedule import candidates, is_eligible
from app.bank.templates import Variant, load_bank

DAY = date(2027, 1, 31)


def variant(variant_id: str, group: str = "science") -> Variant:
    return Variant(
        variant_id=variant_id,
        base_id=variant_id.split(":", 1)[0],
        group=group,  # type: ignore[arg-type]
        category="space",
        text="Name a thing",
        body="?item wdt:P31 wd:Q1 .",
        min_sitelinks=1,
        min_answers=12,
    )


@pytest.mark.parametrize(
    ("days_ago", "eligible"), [(29, False), (30, True), (None, True)]
)
def test_variant_waits_30_days(days_ago: int | None, eligible: bool) -> None:
    used = (
        {}
        if days_ago is None
        else {"moons:Q2": date.fromordinal(DAY.toordinal() - days_ago)}
    )
    assert is_eligible(variant("moons:Q2"), DAY, used, {}) is eligible


@pytest.mark.parametrize(("days_ago", "eligible"), [(2, False), (3, True)])
def test_other_variants_of_a_template_wait_3_days(
    days_ago: int, eligible: bool
) -> None:
    used = {"moons": date.fromordinal(DAY.toordinal() - days_ago)}
    assert is_eligible(variant("moons:Q3"), DAY, {}, used) is eligible


def test_candidates_give_one_variant_per_template_and_only_the_group() -> None:
    bank = [
        variant("moons:Q2"),
        variant("moons:Q3"),
        variant("elements"),
        variant("countries", group="general"),
    ]
    picked = candidates(bank, "science", DAY, {}, {}, set(), random.Random(1))
    assert sorted(v.base_id for v in picked) == ["elements", "moons"]


def test_candidates_skip_excluded_variants() -> None:
    bank = [variant("elements"), variant("galaxies")]
    picked = candidates(bank, "science", DAY, {}, {}, {"elements"}, random.Random(1))
    assert [v.variant_id for v in picked] == ["galaxies"]


def test_fill_in_the_blank_template_expands(tmp_path: Path) -> None:
    bank_file = tmp_path / "bank.yaml"
    bank_file.write_text(
        """
- id: moons-of
  group: science
  category: space
  text: Name a moon of {name}
  min_sitelinks: 3
  params:
    - {name: Jupiter, qid: Q319}
    - {name: Saturn, qid: Q193}
  body: |
    ?item wdt:P397 wd:{qid} .
"""
    )
    jupiter, saturn = load_bank(bank_file)
    assert (jupiter.variant_id, jupiter.text) == (
        "moons-of:Q319",
        "Name a moon of Jupiter",
    )
    assert "wd:Q193" in saturn.body and saturn.base_id == "moons-of"


def test_real_bank_loads_with_unique_ids() -> None:
    bank = load_bank()
    assert len({v.variant_id for v in bank}) == len(bank)
