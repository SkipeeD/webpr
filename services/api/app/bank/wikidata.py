"""Fetch a template's valid-answer set from the Wikidata SPARQL endpoint."""

from dataclasses import dataclass, field

import httpx

ENDPOINT = "https://query.wikidata.org/sparql"
LANGUAGE = "en"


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


def build_query(body: str, min_sitelinks: int) -> str:
    """Wrap a template's `body` (which binds ?item) with its label, aliases and sitelinks.

    The body is inlined, not put in a sub-query: Wikidata's query engine runs the outer patterns
    first, so a sub-query made it read the sitelink count of every item and time out.
    """
    return f"""
SELECT ?item ?sitelinks ?label (GROUP_CONCAT(DISTINCT STR(?alt); SEPARATOR="|") AS ?alts)
WHERE {{
  {body}
  ?item wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= {min_sitelinks})
  ?item rdfs:label ?label . FILTER(LANG(?label) = "{LANGUAGE}")
  OPTIONAL {{ ?item skos:altLabel ?alt . FILTER(LANG(?alt) = "{LANGUAGE}") }}
}}
GROUP BY ?item ?sitelinks ?label
"""


def parse_results(payload: dict) -> list[WikidataItem]:
    items: list[WikidataItem] = []
    for row in payload["results"]["bindings"]:
        alts = [a for a in row.get("alts", {}).get("value", "").split("|") if a]
        items.append(
            WikidataItem(
                qid=row["item"]["value"].rsplit("/", 1)[-1],
                sitelinks=int(row["sitelinks"]["value"]),
                label=row["label"]["value"],
                alt_labels=alts,
            )
        )
    return items


async def fetch_items(
    client: httpx.AsyncClient, body: str, min_sitelinks: int, contact: str
) -> list[WikidataItem]:
    response = await client.post(
        ENDPOINT,
        data={"query": build_query(body, min_sitelinks)},
        headers={"User-Agent": user_agent(contact), "Accept": "application/sparql-results+json"},
        timeout=60,
    )
    response.raise_for_status()
    return parse_results(response.json())
