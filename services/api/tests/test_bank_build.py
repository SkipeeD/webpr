import pytest

from app.bank.build import TOP_SHARE, build_answers, display_name, priors
from app.bank.wikidata import WikidataItem
from app.normalise import normalise


def item(qid: str, label: str, sitelinks: int, *alts: str) -> WikidataItem:
    return WikidataItem(
        qid=qid, sitelinks=sitelinks, label=label, alt_labels=list(alts)
    )


def test_priors_sum_to_one_and_follow_fame() -> None:
    answers = build_answers([item("Q3134", "Callisto", 50), item("Q3123", "Io", 100)])
    assert [a.canonical for a in answers] == ["Io", "Callisto"]
    assert sum(a.prior_p for a in answers) == pytest.approx(1.0)
    # sitelinks^2: 100² vs 50², so Io is four times as likely.
    assert answers[0].prior_p == pytest.approx(4 * answers[1].prior_p)


def test_a_long_list_still_gives_the_obvious_answer_a_crowd_share() -> None:
    # 395 astronauts: with sitelinks² alone Armstrong had 7%, too little to ever score Orbit.
    links = [130, 120, 90] + [40] * 392
    got = priors(links)
    assert sum(got) == pytest.approx(1.0)
    assert got[0] == pytest.approx(TOP_SHARE, abs=0.005)
    assert got[0] > got[1] > got[2] > got[3]


def test_the_sharpening_is_capped() -> None:
    # A flat list can't be made peaked: every answer as well known as the next.
    assert priors([50] * 40) == pytest.approx([1 / 40] * 40)


def test_duplicate_labels_keep_the_better_known_item() -> None:
    answers = build_answers([item("Q2", "Mercury", 10), item("Q1", "Mercury", 200)])
    assert [(a.qid, a.sitelinks) for a in answers] == [("Q1", 200)]


def test_shared_alias_is_dropped_but_own_names_are_kept() -> None:
    answers = build_answers(
        [
            item("Q1", "Ganymede", 90, "Jupiter III", "Big Moon"),
            item("Q2", "Titan", 90, "Saturn VI", "Big Moon"),
        ]
    )
    by_name = {a.canonical: a.aliases for a in answers}
    assert by_name["Ganymede"] == {"ganymede", "jupiter iii"}
    assert by_name["Titan"] == {"titan", "saturn vi"}


def test_one_letter_aliases_are_dropped() -> None:
    (hydrogen,) = build_answers([item("Q556", "hydrogen", 200, "H")])
    assert hydrogen.aliases == {"hydrogen"}


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("The Ring Nebula!", "ring nebula"),
        ("Saint-Étienne", "saint etienne"),
        ("  Io ", "io"),
        ("The", "the"),
        ("Alpha Centauri A", "alpha centauri a"),
    ],
)
def test_normalise(raw: str, expected: str) -> None:
    assert normalise(raw) == expected


def test_extra_aliases_keep_one_letter_symbols():
    from app.bank.wikidata import WikidataItem

    (oxygen,) = build_answers(
        [WikidataItem(qid="Q629", sitelinks=200, label="oxygen", extra_aliases=["O"])]
    )
    assert oxygen.aliases == {"oxygen", "o"}


@pytest.mark.parametrize(
    ("label", "shown"),
    [
        ("Audi AG", "Audi"),
        ("Ford Motor Company", "Ford"),
        ("Suzuki Motor Corporation", "Suzuki"),
        ("AB Volvo", "Volvo"),
        # "Group" is part of real names ("Daisetsuzan Volcanic Group"): kept.
        ("Mercedes-Benz Group", "Mercedes-Benz Group"),
        ("Tata Motors Limited", "Tata Motors"),
        ("Toyota", "Toyota"),
        ("Group", "Group"),
    ],
)
def test_display_name_drops_legal_forms(label, shown):
    assert display_name(label) == shown


def test_company_keeps_its_full_name_as_alias():
    from app.bank.wikidata import WikidataItem

    (audi,) = build_answers([WikidataItem(qid="Q23317", sitelinks=90, label="Audi AG")])
    assert audi.canonical == "Audi" and audi.aliases == {"audi", "audi ag"}
