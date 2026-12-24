"""Authored Day 4.4 retrieval fixture, separate from the public benchmark."""

import math
import statistics
import time

from app.services.personal import chunk_lines, embed, plain_lines, ranked

FIXTURES = {
    "migration": "The blue deployment persists session records in Redis. Cutover validation compares session counts before switching traffic.",
    "security": "For the fictional portal consent is mandatory before transmitting account records to an external service. Deleting a personal index removes its vectors.",
    "pdf": "The test report uses Nirmala UI and Chromium shaping to render Malayalam conjuncts. Unicode remains selectable in the export.",
    "react": "When a React component receives properties from its parent, treat those props as immutable. Derived state should stay out of effect handlers.",
    "sql": "The mock finance stack uses SQL window functions to calculate a rolling average. Partition by account and order by timestamp.",
    "model": "Prevent leakage by putting related examples into the same cross-validation group. Compare macro F1 across splits.",
    "index": "The knowledge library indexes Markdown into bounded chunks and uses reciprocal rank fusion across vectors and keywords.",
    "interview": "For a mock interview explain an engineering tradeoff with situation, task, action and result. State how you verified outcomes.",
    "planning": "Allocate half-hour study slots using remaining weekly time. Revise weak topics after recent assessments and follow prerequisites first.",
    "job": "The mock hiring workflow requires a human approval before sending job correspondence. Approval binds to the specific draft.",
    "deploy": "When deploying a frontend release, first verify rollback instructions and test its API contract. Monitor error rate and latency.",
    "ats": "An ATS-oriented résumé uses simple linear headings, confirmed qualifications and no table-based layout.",
}
CASES = [
    ("which storage preserves sign-ins at transition", {"migration"}),
    ("permission before sharing private profile data", {"security"}),
    ("how does Malayalam font shaping work in export", {"pdf"}),
    ("where should React derived values be calculated", {"react"}),
    ("calculate moving mean per customer in SQL", {"sql"}),
    ("how to avoid overlap between evaluation and training folds", {"model"}),
    ("how is keyword evidence combined with embeddings", {"index"}),
    ("my interview answer needs to explain a result and checks", {"interview"}),
    ("where do prerequisites and failed quizzes affect the schedule", {"planning"}),
    ("who must authorize an application follow-up", {"job"}),
    ("rollback contract and release monitoring", {"deploy"}),
    ("how to make an ATS friendly CV", {"ats"}),
    (
        "how should a new React UI release be tested and rolled back",
        {"deploy", "react"},
    ),
    ("what privacy consent and outbound approval are required", {"security", "job"}),
]


def main():
    records = [
        dict(_id=k, title=k, data={"chunks": embed(chunk_lines(plain_lines(v)))})
        for k, v in FIXTURES.items()
    ]
    scores = {}
    duration = []
    cited = 0
    for q, relevant in CASES:
        start = time.perf_counter()
        hits, ranks = ranked(q, records, 3)
        duration.append((time.perf_counter() - start) * 1000)
        cited += any(any(h["title"] == name for name in relevant) for h in hits)
        for method, ranking in ranks.items():
            seen = list(dict.fromkeys(k for k, _ in ranking))[:3]
            pos = [i for i, k in enumerate(seen, 1) if k in relevant]
            ideal = sum(
                1 / math.log2(i + 1) for i in range(1, min(3, len(relevant)) + 1)
            )
            scores.setdefault(method, []).append(
                (
                    len(pos) / len(relevant),
                    1 / pos[0] if pos else 0,
                    sum(1 / math.log2(i + 1) for i in pos) / ideal,
                )
            )
    for method, rows in scores.items():
        print(method, *[round(statistics.mean(col), 3) for col in zip(*rows)])
    print(
        "Relevant cited",
        cited,
        "of",
        len(CASES),
        "median ms",
        round(statistics.median(duration), 2),
    )
    hits, _ = ranked("xyzzysnark chloroplast astrophotonic", records, 3)
    print("Unsupported fixture", len(hits), "hits")


if __name__ == "__main__":
    main()
