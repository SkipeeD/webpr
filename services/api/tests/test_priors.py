import pytest

from app.bank.priors import blend, question, tally
from app.llm import LlmError, parse_answers

ALIASES = {"europa": 1, "io": 2, "ganymede": 3, "callisto": 4, "jupiter ii": 1}


def test_tally_matches_like_the_game():
    t = tally(["Europa", "europa!", "Ganymed", "Jupiter II", "Titan", "  "], ALIASES)
    assert t.counts == {1: 3, 3: 1}
    assert t.unmatched == {"titan": 1}
    assert t.total == 6


def test_blend_sums_to_one_and_follows_counts():
    wiki = {1: 0.4, 2: 0.3, 3: 0.2, 4: 0.1}
    p = blend(wiki, {2: 150, 1: 50}, alpha=20)
    assert sum(p.values()) == pytest.approx(1.0)
    assert p[2] > p[1] > p[3] > p[4] > 0
    assert p[2] == pytest.approx((150 + 20 * 0.3) / 220)


def test_blend_without_simulated_answers_keeps_wikidata():
    wiki = {1: 0.7, 2: 0.3}
    assert blend(wiki, {}) == pytest.approx(wiki)


def test_question_names_the_prompt_and_count():
    q = question("Name a moon of Jupiter", "mostly students", n=50)
    assert "Name a moon of Jupiter" in q and "50" in q and "mostly students" in q


@pytest.mark.parametrize(
    ("reply", "answers"),
    [
        ('[{"answer": "Io"}, {"answer": " Europa "}]', ["Io", "Europa"]),
        ('```json\n["Io", "Europa"]\n```', ["Io", "Europa"]),
        ('[{"answer": ""}, {"answer": "Io"}, 3]', ["Io"]),
    ],
)
def test_parse_answers(reply, answers):
    assert parse_answers(reply) == answers


def test_parse_answers_without_json():
    with pytest.raises(LlmError):
        parse_answers("Sorry, I can't help with that.")


def test_old_priors_are_rebuilt_from_sitelinks_squared() -> None:
    from app.bank.build import priors as sharpen
    from app.priors import wiki_prior

    links = [130, 120, 90] + [40] * 50
    old = [s * s for s in links]
    rows = [(i, p / sum(old), None) for i, p in enumerate(old)]
    got = wiki_prior(rows)
    assert list(got.values()) == pytest.approx(sharpen(links))


def test_stored_wikidata_priors_are_used_as_they_are() -> None:
    from app.priors import wiki_prior

    assert wiki_prior([(1, 0.9, 0.6), (2, 0.1, 0.4)]) == {1: 0.6, 2: 0.4}
