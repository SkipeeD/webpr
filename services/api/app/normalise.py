"""Answer normalisation: step 1 of matching in 2-scoring.md.

The same function builds alias keys when answers are stored and normalises what players type,
so both sides always agree.
"""

import re

from unidecode import unidecode

_LEADING_ARTICLES = ("the ", "a ", "an ")
_NOT_WORD = re.compile(r"[^a-z0-9]+")


def normalise(text: str) -> str:
    """Casefold, strip accents and punctuation, drop a leading article, collapse spaces.

    "The Ring Nebula!" -> "ring nebula", "Ţara Românească" -> "tara romaneasca",
    "Saint-Étienne" -> "saint etienne".
    """
    plain = unidecode(text).casefold()
    words = _NOT_WORD.sub(" ", plain).strip()
    for article in _LEADING_ARTICLES:
        if words.startswith(article) and len(words) > len(article):
            words = words[len(article) :]
            break
    return words
