"""Fixed additional questions excluded from setting retrieval weights."""

import math, time
from app.services.knowledge import retrieve

QUERIES = """Cross validation|How can I avoid leakage across folds
Precision and recall|What fraction of predicted positives are correct
Neural networks|How does backpropagation change model weights
Embeddings|How to compare semantic vectors
RAG|How to ground generated answers with passages
Graph retrieval|Follow relationships with a traversal limit
FastAPI|validate HTTP endpoint request contracts
MongoDB|When should I embed related document fields
REST API|How to prevent duplicate effects on retries
Docker|Build a container image without secrets
Linux|Inspect file permissions on a service account
Data structures|Which queue is useful for breadth first traversal
Testing|How to reproduce a defect as a regression
Learning roadmap|Schedule a baseline and practice milestones
Spaced repetition|When should I revisit flashcards after an error
Resume writing|Write an achievement without made up metrics
Cover letter|Connect my experience with an employer requirement in a letter
Company research|How to investigate an employer before interviewing
Interview follow-up|How do I thank an interviewer and ask about next steps
Data analysis|Check outliers before reporting trends
Figma|Prototype the empty state of an interface
Blender|Compare render time for two lighting setups
AutoCAD|Floor plan dimensions and scale
Git|How to review changes before a commit
TypeScript|How to represent request states with discriminated unions
HTML|Make form labels accessible
Portfolio|How can I present constraints in a case study
Professional development|Ask a mentor to review my practice
Data Scientist|Which role uses Python and machine learning
Graphic Designer|What role uses Photoshop and Illustrator"""
if __name__ == "__main__":
    start = time.perf_counter()
    stats = {}
    graph = 0
    for row in QUERIES.splitlines():
        target, q = row.split("|")
        hits, links, ranks = retrieve(q)
        graph += any(target in [e["a"], e["b"]] for e in links)
        for key, items in ranks.items():
            stats.setdefault(key, []).append(
                items.index(target) + 1 if target in items[:3] else 0
            )
    for key, s in stats.items():
        print(
            key,
            *[
                round(x / len(s), 4)
                for x in [
                    sum(bool(i) for i in s),
                    sum(1 / i for i in s if i),
                    sum(1 / math.log2(1 + i) for i in s if i),
                ]
            ],
        )
    print(graph, time.perf_counter() - start)
