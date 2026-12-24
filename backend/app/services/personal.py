"""Owner-scoped personal retrieval. Documents and their vectors share one record."""

import unicodedata
from collections import Counter
from hashlib import sha256

import numpy as np
from anyio import to_thread
from fastapi import HTTPException

from .encoder import encoder
from .guide import blocked, clean
from .knowledge import KB, tokens

MAX_DOCUMENTS = 16
MAX_CHUNKS = 30
KINDS = (
    "pdf",
    "docx",
    "png",
    "jpeg",
    "jpg",
    "txt",
    "md",
    "resume",
    "lesson",
    "document",
    "project",
    "note",
)


def normalized(text):
    return " ".join(unicodedata.normalize("NFKC", text).split())


def chunk_lines(lines):
    chunks = []
    current = []
    label = None
    for line in lines:
        words = normalized(line["text"]).split()
        if not words:
            continue
        next_label = (line["section"][:120], line["page"])
        if next_label != label and current:
            chunks.append(dict(text=" ".join(current), section=label[0], page=label[1]))
            current = []
        label = next_label
        current.extend(words)
        while len(current) >= 55:
            chunks.append(
                dict(text=" ".join(current[:55]), section=label[0], page=label[1])
            )
            current = current[46:]
            if len(chunks) >= MAX_CHUNKS:
                return chunks[:MAX_CHUNKS]
        if len(chunks) >= MAX_CHUNKS:
            return chunks[:MAX_CHUNKS]
    if current:
        chunks.append(dict(text=" ".join(current), section=label[0], page=label[1]))
    return chunks[:MAX_CHUNKS]


def plain_lines(text):
    section = "Document"
    for line in text[:36000].splitlines():
        if line.startswith("#"):
            section = line.lstrip("# ").strip()[:120] or section
        yield dict(text=line, section=section, page=None)


def embed(chunks):
    if not chunks:
        raise HTTPException(422)
    vectors = encoder().encode([c["text"] for c in chunks])
    return [c | {"vector": row.tolist()} for c, row in zip(chunks, vectors)]


def digest(chunks):
    return sha256(
        normalized(" ".join(c["text"] for c in chunks)).casefold().encode()
    ).hexdigest()


async def owned_docs(db, owner, ids=(), kind="all"):
    filt = {"owner": owner, "kind": "knowledge"}
    if ids:
        filt["_id"] = {"$in": list(ids)}
    if kind != "all" and not ids:
        filt["data.format"] = kind
    results = await db.studio.find(filt).limit(MAX_DOCUMENTS).to_list(MAX_DOCUMENTS)
    if ids and len(results) != len(set(ids)):
        raise HTTPException(404)
    return [r for r in results if kind == "all" or r["data"]["format"] == kind]


def search(query, records, limit):
    return ranked(query, records, limit)[0]


def ranked(query, records, limit):
    pool = [
        (record, c, i)
        for record in records
        for i, c in enumerate(record["data"]["chunks"])
    ]
    terms = set(tokens(query)) - {
        "the",
        "a",
        "an",
        "how",
        "is",
        "what",
        "for",
        "from",
        "to",
        "of",
        "in",
        "it",
        "and",
        "does",
        "do",
        "about",
        "tell",
        "me",
        "my",
    }
    if not pool or not terms:
        return [], {}
    counts = [Counter(tokens(c["text"])) for _, c, _ in pool]
    average = sum(map(Counter.total, counts)) / len(counts) or 1
    idf = {
        t: np.log((len(pool) + 1) / (0.5 + sum(t in c for c in counts))) for t in terms
    }
    sparse = [
        sum(
            idf[t] * c[t] * 2.2 / (c[t] + 1.2 * (0.25 + 0.75 * c.total() / average))
            for t in terms
        )
        for c in counts
    ]
    dense = (
        np.array([c["vector"] for _, c, _ in pool], dtype=np.float32)
        @ encoder().encode([query])[0]
    )
    ids = range(len(pool))
    dr = {i: j for j, i in enumerate(sorted(ids, key=lambda i: -dense[i]))}
    sr = {
        i: j
        for j, i in enumerate(sorted(ids, key=lambda i: -sparse[i]))
        if sparse[i] > 0
    }
    fusion = {i: 1 / (20 + dr[i]) + (1 / (20 + sr[i]) if i in sr else 0) for i in ids}
    rerank = {
        i: 8 * fusion[i]
        + 0.4 * float(dense[i])
        + 0.3 * len(terms & counts[i].keys()) / len(terms)
        for i in ids
    }
    ordered = {
        name: sorted(ids, key=lambda i: -values[i])
        for name, values in (
            ("dense", dense),
            ("sparse", sparse),
            ("hybrid", fusion),
            ("reranked", rerank),
        )
    }
    hits = []
    for i in ordered["hybrid"]:
        record, c, index = pool[i]
        if (sparse[i] <= 0 and dense[i] < 0.52) or blocked(c["text"]):
            continue
        hits.append(
            dict(
                id=f"D{record['_id']}-{index}",
                title=record["title"],
                kind="personal",
                text=c["text"],
                page=c["page"],
                section=c["section"],
                url="",
                dense=float(dense[i]),
                bm25=float(sparse[i]),
                rrf=fusion[i],
                score=fusion[i],
            )
        )
        if len(hits) >= limit:
            break
    return hits, {
        k: [(pool[i][0]["_id"], pool[i][2]) for i in v] for k, v in ordered.items()
    }


def provider_safe(value):
    return clean(value).strip() if value and not blocked(value) else ""


async def graph(db, owner, profile):
    nodes = {}
    edges = []

    def node(label, kind):
        label = normalized(label)[:120]
        if label:
            nodes.setdefault(label, kind)
        return label

    def add(a, rel, b, source, confidence):
        if a and b and a != b:
            edge = dict(a=a, b=b, rel=rel, source=source, confidence=confidence)
            if edge not in edges:
                edges.append(edge)

    profile_node = node("My career profile", "profile")
    role = node(profile.get("target", ""), "target role")
    add(profile_node, "targets", role, "Profile target", "confirmed")
    for field, kind in (
        ("qualification", "education"),
        ("certifications", "certification"),
        ("objective", "goal"),
    ):
        add(
            profile_node,
            "records",
            node(profile.get(field, ""), kind),
            "Profile " + field,
            "self-reported",
        )
    known = {s["name"].casefold() for s in profile.get("skills", [])}
    for skill in profile.get("skills", [])[:30]:
        add(
            profile_node,
            "confirmed skill",
            node(skill["name"], "skill"),
            "Skill inventory",
            "confirmed",
        )
    for e in KB["edges"]:
        if e["a"] == role and e["rel"] in ("requires", "benefits from"):
            label = "covers" if e["b"].casefold() in known else "suggested gap"
            add(role, label, node(e["b"], "skill"), "Public role checklist", "derived")
        if e["rel"] in ("builds on", "study with") and e["a"] in nodes:
            add(
                e["a"],
                e["rel"],
                node(e["b"], KB["nodes"][e["b"]]),
                "Public knowledge base",
                "reference",
            )
    filt = {
        "owner": owner,
        "kind": {
            "$in": [
                "knowledge",
                "lesson",
                "document",
                "roadmap",
                "goal",
                "exam",
                "interview44",
            ]
        },
    }
    async for r in (
        db.studio.find(
            filt,
            {
                "title": 1,
                "kind": 1,
                "data.tag": 1,
                "data.score": 1,
                "data.format": 1,
                "data.finished": 1,
            },
        )
        .sort("modified", -1)
        .limit(45)
    ):
        kind = r["kind"]
        label = node(
            r["title"], r["data"].get("format") if kind == "knowledge" else kind
        )
        add(profile_node, "saved", label, "Personal library", "stored")
        topic = (
            node(r["data"].get("tag", ""), "topic")
            if kind in ("lesson", "knowledge")
            else ""
        )
        add(label, "covers", topic, "Saved topic", "stored")
        if r["data"].get("finished") and "score" in r["data"]:
            add(
                label,
                "received",
                node(str(r["data"]["score"]) + "% practice score", "assessment result"),
                "Stored attempt",
                "measured",
            )
    for e in KB["edges"]:
        if e["a"] in nodes and e["rel"] in ("builds on", "study with"):
            add(
                e["a"],
                e["rel"],
                node(e["b"], KB["nodes"][e["b"]]),
                "Public knowledge base",
                "reference",
            )
    return dict(nodes=nodes, edges=edges, docs=[])


def traverse(query, network):
    keys = set(tokens(query))
    seeds = {
        name
        for name in network["nodes"]
        if keys
        & set(tokens(name)) - {"my", "career", "profile", "the", "a", "and", "in"}
    }
    edges = []
    for depth in range(2):
        for e in network["edges"]:
            if e not in edges and (e["a"] in seeds or (depth == 0 and e["b"] in seeds)):
                edges.append(e)
                if len(edges) >= 6:
                    return edges
        seeds = {e["b"] for e in edges}
    return edges


async def context_hits(db, owner, ids, question, limit=4, kind="all"):
    records = await owned_docs(db, owner, ids, kind)
    return await to_thread.run_sync(search, question, records, limit)
