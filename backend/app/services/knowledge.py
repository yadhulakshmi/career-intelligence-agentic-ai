"""Original study notes and editorial role profiles. No account data in this index."""

import hashlib
import json
import re
from collections import Counter
from functools import lru_cache

import numpy as np

from .career import ROLES
from .encoder import ROOT, encoder

NOTES = {
    "SQL": (
        "Tabular data",
        "Join orders to customers by key. Compare row counts before and after the join to detect duplicates.",
        "https://www.postgresql.org/docs/current/tutorial.html",
    ),
    "Python": (
        "Programming basics",
        "Write a function to clean missing values. Test empty inputs and unexpected types before processing a file.",
        "https://docs.python.org/3/tutorial/",
    ),
    "Machine Learning": (
        "Python",
        "Split observations before fitting transformations. Compare a baseline and a classifier on held-out data to detect overfitting.",
        "https://scikit-learn.org/stable/getting_started.html",
    ),
    "React": (
        "JavaScript",
        "Break a screen into components. Keep the minimal state in their common parent and derive filtered views during rendering.",
        "https://react.dev/learn",
    ),
    "JavaScript": (
        "HTML",
        "Practice event handling by validating a form. Use keyboard and pointer input to test the same action.",
        "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    ),
    "TypeScript": (
        "JavaScript",
        "Model request states with discriminated unions and handle each case before reading response fields.",
        "https://www.typescriptlang.org/docs/handbook/intro.html",
    ),
    "HTML": (
        "Web basics",
        "Create a semantic page with a heading hierarchy, landmarks and explicit form labels.",
        "https://developer.mozilla.org/en-US/docs/Web/HTML",
    ),
    "CSS": (
        "HTML",
        "Use grid for page layout. Test reflow at narrow widths and with zoom enabled.",
        "https://developer.mozilla.org/en-US/docs/Web/CSS",
    ),
    "Git": (
        "Command line",
        "Create a branch, inspect a diff and explain why each change belongs in the commit.",
        "https://git-scm.com/book/en/v2",
    ),
    "PostgreSQL": (
        "SQL",
        "Read an execution plan before adding an index. Compare timings using representative data.",
        "https://www.postgresql.org/docs/current/using-explain.html",
    ),
    "Excel": (
        "Tabular data",
        "Summarize a sales table by month. Reconcile totals against raw rows and document missing records.",
        "",
    ),
    "Figma": (
        "UI Design",
        "Prototype an accessible interaction with error, focus and empty states. Ask a peer to test the flow.",
        "",
    ),
    "Tableau": (
        "Tabular data",
        "Build a dashboard with filters, explicit units and a text summary of the trend.",
        "",
    ),
    "AutoCAD": (
        "Technical drawing",
        "Draw a floor plan with layers for walls and dimensions. Verify scale before exporting.",
        "",
    ),
    "Blender": (
        "3D modeling",
        "Block out a simple scene and compare two lighting setups. Record render time and visual tradeoffs.",
        "https://docs.blender.org/manual/en/latest/",
    ),
    "Interview preparation": (
        "Portfolio",
        "Use STAR for behavioral interviews. Describe the situation, task, action and result. Separate your contribution from team outcomes.",
        "",
    ),
    "Portfolio": (
        "Project planning",
        "Publish a case study with a problem statement, constraints, tradeoffs and reproducible results. Remove private data first.",
        "",
    ),
    "Career transition": (
        "Portfolio",
        "For a career change identify transferable skills, select a target role and build a small project demonstrating one missing requirement.",
        "",
    ),
    "Professional development": (
        "Feedback",
        "Ask a mentor for feedback on one observable behavior. Agree on a practice task and review it together next month.",
        "",
    ),
    "Technical interview": (
        "Programming basics",
        "Clarify constraints, solve a small example aloud, explain complexity and test boundary cases before optimizing.",
        "",
    ),
}


NOTES.update(
    {
        "Cross validation": (
            "Machine Learning",
            "Estimate generalization on several folds. Fit feature transformations only on each training partition. Group related records to prevent leakage.",
            "",
        ),
        "Precision and recall": (
            "Machine Learning",
            "Precision measures correct positive predictions among predicted positives. Recall measures recovered positives among actual positives. Compare both as thresholds change.",
            "",
        ),
        "Neural networks": (
            "Python",
            "A forward pass produces predictions. Backpropagation differentiates the loss and an optimizer adjusts weights. Check validation loss for overfitting.",
            "",
        ),
        "Embeddings": (
            "Machine Learning",
            "Encode documents and queries with compatible models. Compare normalized vectors by dot product and inspect nearest neighbors for semantic relevance.",
            "",
        ),
        "RAG": (
            "Embeddings",
            "Retrieve relevant passages, construct grounded context, generate a response and validate cited evidence. Abstain when evidence is missing.",
            "",
        ),
        "Graph retrieval": (
            "RAG",
            "Follow typed relationships from a seed node. Limit traversal depth and record each evidence path to support citations.",
            "",
        ),
        "FastAPI": (
            "Python",
            "Define request models and response contracts for HTTP endpoints. Test invalid input, authentication and cross-account isolation.",
            "",
        ),
        "MongoDB": (
            "Tabular data",
            "Model bounded related fields as embedded documents. Index owner and timestamp for recent activity queries. Use atomic updates for state transitions.",
            "",
        ),
        "REST API": (
            "HTTP",
            "Design resource URLs and status codes. Use idempotency keys to prevent duplicate side effects on retries.",
            "",
        ),
        "Docker": (
            "Command line",
            "Build a minimal container image with pinned dependencies. Run as a non-root user and inject secrets at runtime.",
            "",
        ),
        "Linux": (
            "Command line",
            "Inspect process resource usage and file permissions. Grant only the access required by the service account.",
            "",
        ),
        "Data structures": (
            "Programming basics",
            "Choose a hash map for key lookup and a queue for breadth-first traversal. Compare memory cost and worst-case complexity.",
            "",
        ),
        "Testing": (
            "Programming basics",
            "Separate unit, integration and browser tests. Reproduce a defect with a failing case before implementing a regression fix.",
            "",
        ),
        "Learning roadmap": (
            "Project planning",
            "Start with a baseline assessment. Schedule prerequisite topics first. Alternate study and project work, then revisit missed questions after a week.",
            "",
        ),
        "Spaced repetition": (
            "Learning roadmap",
            "Recall a concept before opening notes. Schedule another attempt tomorrow after an error or extend the interval after repeated success.",
            "",
        ),
        "Resume writing": (
            "Portfolio",
            "Write a concise summary tied to verified skills. Describe an action, its scope and documented impact. Leave unsupported metrics blank.",
            "",
        ),
        "Cover letter": (
            "Resume writing",
            "Identify a role requirement and connect it to one confirmed example. Close with a specific request for a conversation.",
            "",
        ),
        "Company research": (
            "Career transition",
            "Compare an employer's official product and career pages. Separate dated facts from assumptions and prepare questions for the interviewer.",
            "",
        ),
        "Interview follow-up": (
            "Interview preparation",
            "Thank the interviewer, refer to a specific discussion and ask about next steps. Check the recipient before sending.",
            "",
        ),
        "Data analysis": (
            "SQL",
            "Check for missing values, duplicates and outliers. Define a denominator before reporting trends and record assumptions.",
            "",
        ),
    }
)


def build():
    nodes = {}
    edges = []
    docs = []

    def node(name, kind):
        nodes.setdefault(name, kind)

    def edge(a, rel, b):
        edges.append(dict(a=a, rel=rel, b=b))

    def chunk(title, kind, body, url=""):
        words = " ".join(body.split()).split()
        for i in range(0, len(words), 32):
            docs.append(
                dict(
                    id="K" + str(len(docs) + 1),
                    title=title,
                    kind=kind,
                    text=" ".join(words[i : i + 36]),
                    url=url,
                )
            )

    for title, (pre, body, url) in NOTES.items():
        kind = "technology" if url else "skill"
        node(title, kind)
        nodes[title] = kind
        node(pre, "skill")
        edge(title, "builds on", pre)
        chunk(title, kind, body, url)
        if url:
            label = title + " guide"
            node(label, "resource")
            edge(title, "study with", label)
            chunk(
                label,
                "resource",
                "Practice " + title + " with the linked documentation. " + body,
                url,
            )
    for code, title, a, b in ROLES:
        node(title, "role")
        for fields, rel in [(a, "requires"), (b, "benefits from")]:
            for skill in fields.split():
                name = skill.replace("-", " ")
                node(name, "skill")
                edge(title, rel, name)
        chunk(
            title,
            "role",
            f"Core tools for {title} include {a.replace('-', ' ')}. Additional practice areas include {b.replace('-', ' ')}.",
        )
        for family, other, *_ in ROLES:
            if family == code and other < title:
                edge(title, "shares SOC family with", other)
    return dict(nodes=nodes, edges=edges, docs=docs)


KB = build()


def tokens(text):
    return re.findall(r"[a-z0-9+#]+", text.lower())


@lru_cache(maxsize=1)
def index():
    texts = [d["title"] + " " + d["text"] for d in KB["docs"]]
    path = ROOT / (
        "guide-" + hashlib.sha256(json.dumps(texts).encode()).hexdigest()[:12] + ".npy"
    )
    if not path.exists():
        data = encoder().encode(texts).astype("float32")
        np.save(path, data)
    return np.load(path, allow_pickle=False, mmap_mode="r"), [
        Counter(tokens(t)) for t in texts
    ]


def graph(q, seed=""):
    names = [
        n
        for n in KB["nodes"]
        if re.search(r"(?<!\w)" + re.escape(n) + r"(?!\w)", q, re.I)
    ]
    if not names and seed:
        names = [seed]
    links = []
    seen = set(names)
    for depth in range(2):
        following = []
        for n in names[:4]:
            for e in KB["edges"]:
                if n not in (e["a"], e["b"]) or e in links:
                    continue
                links.append(e)
                following.extend([e["a"], e["b"]])
                if len(links) >= 12:
                    return links
        names = sorted(set(following) - seen)
        seen.update(following)
    return links


def retrieve(q, kind="all", k=4):
    vectors, counts = index()
    query = set(tokens(q)) - set(
        "what do i a should for how to my the and in is of me learn can with about".split()
    )
    docs = KB["docs"]
    ids = [i for i, d in enumerate(docs) if kind in ("all", d["kind"])]
    avg = np.mean([c.total() for c in counts])
    dense = vectors @ encoder().encode([q])[0]
    idf = {
        t: np.log((len(docs) + 1) / (0.5 + sum(t in c for c in counts))) for t in query
    }
    sparse = [
        sum(
            idf[t] * c[t] * 2.2 / (c[t] + 1.2 * (0.25 + 0.75 * c.total() / avg))
            for t in query
        )
        for c in counts
    ]

    def order(scores):
        return sorted(ids, key=lambda i: -scores[i])

    a, b = order(dense), order(sparse)
    fusion = {
        i: 1 / (20 + a.index(i)) + (1 / (20 + b.index(i)) if sparse[i] else 0)
        for i in ids
    }
    h = order(fusion)
    pool = h[: max(12, k)]
    rerank = {
        i: float(
            8 * fusion[i]
            + 0.4 * dense[i]
            + 0.3 * len(query & counts[i].keys()) / max(1, len(query))
            + 0.35 * (docs[i]["title"].lower() in q.lower())
        )
        for i in pool
    }
    final = sorted(pool, key=lambda i: -rerank[i])
    ranks = {
        name: [docs[i]["title"] for i in values]
        for name, values in zip(
            ("dense", "sparse", "hybrid", "reranked"), (a, b, h, final)
        )
    }
    hits = (
        [
            dict(
                **docs[i],
                score=round(rerank[i], 4),
                dense=round(float(dense[i]), 4),
                bm25=round(float(sparse[i]), 4),
                rrf=round(fusion[i], 5),
            )
            for i in pool
            if sparse[i] > 0 or dense[i] > 0.48
        ][:k]
        if query
        else []
    )
    return hits, graph(q, hits[0]["title"]) if hits else [], ranks
