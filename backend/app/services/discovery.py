import asyncio
import json
import time
from html.parser import HTMLParser
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

from .encoder import ROOT

lock = asyncio.Lock()
TTL = 21600
MAX_STALE = 86400


class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skipped = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skipped += 1
        if tag in ("p", "li", "br", "h2", "h3", "h4", "div") and not self.skipped:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skipped = max(0, self.skipped - 1)

    def handle_data(self, data):
        if not self.skipped:
            self.parts.append(data)


def normalize_jobs(jobs, timestamp):
    result = {}
    for row in jobs[:100]:
        try:
            url = urlsplit(str(row["url"]))
            if (
                url.netloc != "remotive.com"
                or url.scheme != "https"
                or not url.path.startswith("/remote-jobs/")
            ):
                continue
            canonical = "https://remotive.com" + url.path.rstrip("/")
            parser = TextOnly()
            parser.feed(str(row.get("description", ""))[:36000])
            result.setdefault(
                canonical,
                {
                    k: str(row.get(k, ""))[:250]
                    for k in (
                        "title",
                        "company_name",
                        "candidate_required_location",
                        "publication_date",
                        "category",
                        "job_type",
                    )
                }
                | dict(
                    url=canonical,
                    source="Remotive",
                    workplace="Remote",
                    description="\n".join(
                        " ".join(s.split())
                        for s in "".join(parser.parts).splitlines()
                        if s.strip()
                    )[:6000],
                    retrieved_at=timestamp,
                ),
            )
        except (KeyError, ValueError, TypeError):
            continue
    return list(result.values())


async def feed():
    path = ROOT / "remotive.json"
    attempt = ROOT / "remotive-attempt"
    async with lock:
        now = int(time.time())
        cached = []
        stamp = 0
        if path.exists():
            try:
                cached = json.loads(path.read_text(encoding="utf8")) or []
                stamp = int(path.stat().st_mtime)
            except (OSError, ValueError):
                pass
        if cached and now - stamp < TTL and all("retrieved_at" in r for r in cached):
            return [r | {"stale": False} for r in cached]
        recent = max(int(attempt.stat().st_mtime) if attempt.exists() else 0, stamp)
        if now - recent >= TTL:
            attempt.touch()
            try:
                async with httpx.AsyncClient(timeout=10, trust_env=False) as client:
                    res = await client.get(
                        "https://remotive.com/api/remote-jobs?limit=100"
                    )
                    res.raise_for_status()
                    rows = normalize_jobs(res.json()["jobs"], now)
                    path.write_text(json.dumps(rows), encoding="utf8")
                    return [r | {"stale": False} for r in rows]
            except (ValueError, KeyError, httpx.HTTPError, TypeError):
                pass
        if cached and now - stamp <= MAX_STALE:
            return [
                r | {"stale": True, "retrieved_at": r.get("retrieved_at", stamp)}
                for r in cached
            ]
        raise HTTPException(503)


def filter_jobs(
    rows, keywords="", location="", employment="", role="", experience="", since=""
):
    tokens = keywords.casefold().split()[:8]
    result = []
    for row in rows:
        headline = (row["title"] + " " + row["category"]).casefold()
        body = (headline + " " + row.get("description", "")).casefold()
        if not all(t in body for t in tokens):
            continue
        if role and not all(t in headline for t in role.casefold().split()[:8]):
            continue
        if experience and experience.casefold() not in headline:
            continue
        if (
            location
            and location.casefold() not in row["candidate_required_location"].casefold()
        ):
            continue
        if employment and employment != row.get("job_type"):
            continue
        if since and row.get("publication_date", "")[:10] < since:
            continue
        result.append(row)
    return result
