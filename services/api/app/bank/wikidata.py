"""Fetch a template's valid-answer set from the Wikidata SPARQL endpoint."""

import asyncio
from dataclasses import dataclass, field

import httpx

ENDPOINT = "https://query.wikidata.org/sparql"
# Wikidata's public service is shared and often busy: retry rate limits (429) and overload (5xx).
RETRY_STATUSES = {429, 500, 502, 503, 504}
RETRY_WAITS_S = (5.0, 20.0)
LANGUAGE = "en"
# Wikidata keeps a name that is the same in every language under "mul" only, with no English
# copy: "Marie Curie", "ISS". Reading just "en" drops those answers and aliases.
ANY_LANGUAGE = "mul"


def user_agent(contact: str) -> str:
    """Wikimedia's robot policy (https://w.wiki/4wJS) requires a User-Agent with contact details
    (a URL or an email). Requests without them are refused with 403."""
    return f"RedshiftPromptBank/0.1 ({contact}) python-httpx"


@dataclass
class WikidataItem:
    qid: str
    sitelinks: int
    label: str
    # English alternative names from skos:altLabel ("Jupiter II" for Europa).
    alt_labels: list[str] = field(default_factory=list)
    # Short forms the template binds to ?extra (element symbols: "Fe"), kept even at 1 letter.
    extra_aliases: list[str] = field(default_factory=list)


def build_query(body: str, min_sitelinks: int) -> str:
    """Wrap a template's `body` (which binds ?item) with its label, aliases and sitelinks.

    The body is inlined, not put in a sub-query: Wikidata's query engine runs the outer patterns
    first, so a sub-query made it read the sitelink count of every item and time out.
    """
    return f"""
SELECT ?item ?sitelinks ?label (GROUP_CONCAT(DISTINCT STR(?alt); SEPARATOR="|") AS ?alts)
       (GROUP_CONCAT(DISTINCT STR(?extra); SEPARATOR="|") AS ?extras)
WHERE {{
  {body}
  ?item wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= {min_sitelinks})
  OPTIONAL {{ ?item rdfs:label ?own . FILTER(LANG(?own) = "{LANGUAGE}") }}
  OPTIONAL {{ ?item rdfs:label ?any . FILTER(LANG(?any) = "{ANY_LANGUAGE}") }}
  BIND(COALESCE(?own, ?any) AS ?label) FILTER(BOUND(?label))
  OPTIONAL {{ ?item skos:altLabel ?alt . FILTER(LANG(?alt) IN ("{LANGUAGE}", "{ANY_LANGUAGE}")) }}
}}
GROUP BY ?item ?sitelinks ?label
"""


def parse_results(payload: dict) -> list[WikidataItem]:
    items: list[WikidataItem] = []
    for row in payload["results"]["bindings"]:
        alts = [a for a in row.get("alts", {}).get("value", "").split("|") if a]
        extras = [a for a in row.get("extras", {}).get("value", "").split("|") if a]
        items.append(
            WikidataItem(
                qid=row["item"]["value"].rsplit("/", 1)[-1],
                sitelinks=int(row["sitelinks"]["value"]),
                label=row["label"]["value"],
                alt_labels=alts,
                extra_aliases=extras,
            )
        )
    return items


async def fetch_items(
    client: httpx.AsyncClient, body: str, min_sitelinks: int, contact: str
) -> list[WikidataItem]:
    for wait in (*RETRY_WAITS_S, None):
        response = await client.post(
            ENDPOINT,
            data={"query": build_query(body, min_sitelinks)},
            headers={
                "User-Agent": user_agent(contact),
                "Accept": "application/sparql-results+json",
            },
            timeout=60,
        )
        if response.status_code not in RETRY_STATUSES or wait is None:
            break
        retry_after = response.headers.get("Retry-After", "")
        await asyncio.sleep(float(retry_after) if retry_after.isdigit() else wait)
    response.raise_for_status()
    return parse_results(response.json())
