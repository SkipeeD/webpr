"""The language model behind simulated-respondent priors (ADR 0003).

Gemini API free tier. Only this module knows the provider: to change it, change this file.
Only prompt text is ever sent here, never player data.
"""

import asyncio
import json
import re

import httpx

ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
BACKUP_MODEL = "gemma-4-31b-it"
RETRY_STATUSES = {429, 500, 502, 503, 504}
RETRY_WAITS_S = (5.0, 20.0)
TIMEOUT_S = 90.0

_ANSWER_LIST = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {"answer": {"type": "STRING"}},
        "required": ["answer"],
    },
}
_JSON_ARRAY = re.compile(r"\[.*\]", re.DOTALL)


class LlmError(Exception):
    pass


def _body(model: str, text: str) -> dict:
    body: dict = {"contents": [{"parts": [{"text": text}]}]}
    # Gemini models take a response schema; Gemma models are asked for JSON in the prompt.
    if model.startswith("gemini"):
        body["generationConfig"] = {
            "responseMimeType": "application/json",
            "responseSchema": _ANSWER_LIST,
        }
    return body


def parse_answers(text: str) -> list[str]:
    """Answers from the model's JSON: [{"answer": "..."}, …] or ["...", …], fenced or not."""
    found = _JSON_ARRAY.search(text)
    if not found:
        raise LlmError("no JSON list in the reply")
    items = json.loads(found.group(0))
    answers = []
    for item in items:
        value = item.get("answer") if isinstance(item, dict) else item
        if isinstance(value, str) and value.strip():
            answers.append(value.strip())
    return answers


async def ask_answers(
    client: httpx.AsyncClient, *, key: str, model: str, text: str
) -> tuple[str, list[str]]:
    """Send one request; return (the model that answered, its answers).

    Retries busy or rate-limited calls, then tries the backup model.
    """
    last = "no attempt"
    for name in dict.fromkeys((model, BACKUP_MODEL)):
        prompt = text
        if not name.startswith("gemini"):
            prompt += '\nReply only with a JSON list like [{"answer": "..."}].'
        for wait in (*RETRY_WAITS_S, None):
            try:
                r = await client.post(
                    ENDPOINT.format(model=name),
                    json=_body(name, prompt),
                    headers={"x-goog-api-key": key},
                    timeout=TIMEOUT_S,
                )
            except httpx.TimeoutException:
                last = f"{name}: timeout"
            else:
                if r.status_code == 200:
                    data = r.json()
                    try:
                        parts = data["candidates"][0]["content"]["parts"]
                    except (KeyError, IndexError) as e:
                        raise LlmError(f"{name}: unexpected reply shape") from e
                    reply = "".join(
                        p.get("text", "") for p in parts if not p.get("thought")
                    )
                    return name, parse_answers(reply)
                last = f"{name}: HTTP {r.status_code}"
                if r.status_code not in RETRY_STATUSES:
                    break
            if wait is None:
                break
            await asyncio.sleep(wait)
    raise LlmError(f"every model failed (last: {last})")
