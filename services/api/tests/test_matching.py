import pytest

from app.matching import match, max_typos, suggest

ALIASES = {
    "io": 1,
    "europa": 2,
    "ganymede": 3,
    "callisto": 4,
    "austria": 10,
    "australia": 11,
    "jupiter ii": 2,
}


def test_exact_after_normalising():
    m = match("  The Europa! ", ALIASES)
    assert (m.answer_id, m.kind) == (2, "exact")


def test_short_answers_need_exact_match():
    assert match("Io", ALIASES).answer_id == 1
    assert match("Ia", ALIASES).kind == "none"


@pytest.mark.parametrize(
    ("typed", "expected"),
    [
        ("Eurpoa", 2),  # transposition counts as one edit
        ("Ganymed", 3),
        ("Calisto", 4),
        ("Ganimeed", 3),  # 8 characters: two edits allowed
    ],
)
def test_typos_within_limit(typed, expected):
    m = match(typed, ALIASES)
    assert (m.answer_id, m.kind) == (expected, "typo")


def test_too_many_typos_is_a_miss():
    assert match("Erpaa", ALIASES).kind == "none"


def test_two_candidates_in_range_is_ambiguous():
    # "austrlia" is within 2 of both Austria and Australia.
    m = match("Austrlia", ALIASES)
    assert (m.answer_id, m.kind) == (None, "ambiguous")


def test_aliases_of_same_answer_are_not_ambiguous():
    assert match("Jupiter I", {"jupiter i": 1, "jupiter ii": 1}).answer_id == 1


def test_empty_input():
    assert match(" !? ", ALIASES).kind == "empty"


@pytest.mark.parametrize(("length", "limit"), [(3, 0), (4, 1), (7, 1), (8, 2), (20, 2)])
def test_max_typos(length, limit):
    assert max_typos(length) == limit


SCIENTISTS = {
    "albert einstein": 1,
    "einstein": 1,
    "marie curie": 2,
    "pierre curie": 3,
    "isaac newton": 4,
}


def test_a_unique_surname_counts():
    assert (
        match("Einstein", SCIENTISTS).answer_id,
        match("Newton", SCIENTISTS).kind,
    ) == (1, "word")


def test_a_shared_surname_does_not():
    assert match("Curie", SCIENTISTS).answer_id is None


def test_suggest_completes_a_unique_start():
    assert suggest("Ganym", ALIASES) == 3
    assert suggest("Aust", ALIASES) is None  # Austria or Australia
    assert suggest("Gan", ALIASES) is None  # too short to suggest


def test_suggest_does_not_offer_another_name_that_merely_sounds_alike():
    assert suggest("Thales", {"rhazes": 1, "euclid": 2}) is None


def test_suggest_reaches_one_edit_past_the_typo_limit():
    assert match("Calixtoo", ALIASES).answer_id is None
    assert suggest("Calixtoo", ALIASES) == 4
    assert suggest("Zzzzzzzz", ALIASES) is None


NAMES = {
    "spider man": 1,
    "leonardo da vinci": 2,
    "vincent van gogh": 3,
    "william shakespeare": 4,
    "lord of the rings": 5,
    "johann sebastian bach": 6,
    "carl philipp emanuel bach": 7,
}


@pytest.mark.parametrize(
    ("typed", "expected", "kind"),
    [
        ("Spiderman", 1, "spacing"),
        ("da Vinci", 2, "part"),
        ("van Gogh", 3, "part"),
        ("Shakespear", 4, "word-typo"),
    ],
)
def test_common_ways_of_writing_a_name(typed, expected, kind):
    m = match(typed, NAMES)
    assert (m.answer_id, m.kind) == (expected, kind)


@pytest.mark.parametrize("typed", ["of the", "Bach", "Shakira"])
def test_loose_rules_do_not_guess(typed):
    assert match(typed, NAMES).answer_id is None
