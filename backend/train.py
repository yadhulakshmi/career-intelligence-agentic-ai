"""Offline grouped evaluation. Run from backend/ after download_career.py."""

import csv
import json
import time
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    precision_recall_fscore_support,
    top_k_accuracy_score,
)
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.tree import DecisionTreeClassifier
from threadpoolctl import threadpool_limits

from adapt import adapt
from app.services.taxonomy import key, normalize, pattern
from download_career import CACHE

SEED = 42
families = {
    "13": "Business & finance",
    "15": "Computing & math",
    "17": "Engineering & architecture",
    "19": "Science",
    "27": "Arts & media",
}


def rows(name):
    with (CACHE / (name + ".txt")).open(encoding="utf-8-sig") as f:
        reader = csv.reader(f, delimiter="\t")
        next(reader)
        yield from reader


def data():
    descriptions = {c: d for c, _, d in rows("Occupation Data") if c[:2] in families}
    skills = {c: set() for c in descriptions}
    missing = 0
    for c, s, *_ in rows("Technology Skills"):
        if c not in skills:
            continue
        if not s.strip():
            missing += 1
            continue
        found = {normalize(m[0])[1].lower() for m in pattern.finditer(s)}
        skills[c].update(found or [key(s)])
    codes = sorted(c for c in descriptions if skills[c] and descriptions[c])
    groups = list(range(len(codes)))
    for i, c in enumerate(codes):
        for j, d in enumerate(codes[:i]):
            if c.split(".")[0] == d.split(".")[0] or len(
                skills[c] & skills[d]
            ) >= 0.75 * len(skills[c] | skills[d]):
                old = groups[i]
                groups = [groups[j] if k == old else k for k in groups]
    y = np.array([c[:2] for c in codes])
    folds = [
        b
        for _, b in StratifiedGroupKFold(5, shuffle=True, random_state=SEED).split(
            codes, y, groups
        )
    ]
    split = [np.concatenate(folds[2:]), folds[1], folds[0]]
    assert all(len(set(y[i])) == 5 for i in split)
    assert sum(len(set(np.array(groups)[i])) for i in split) == len(set(groups))
    counts = Counter(s for i in split[0] for s in skills[codes[i]])
    vocab = sorted(s for s, n in counts.items() if n >= 2)
    x = MultiLabelBinarizer(classes=vocab).fit_transform(
        [skills[c] & set(vocab) for c in codes]
    )
    return (
        x,
        y,
        split,
        vocab,
        [descriptions[c] for c in codes],
        dict(
            records=len(codes),
            excluded=len(descriptions) - len(codes),
            missingExamples=missing,
            groups=len(set(groups)),
            distribution=[dict(Counter(y[i])) for i in split],
        ),
    )


def metrics(y, p):
    labels = list(families)
    pred = np.array(labels)[p.argmax(axis=1)]
    precision, recall, f1, _ = precision_recall_fscore_support(
        y, pred, average="macro", zero_division=0
    )
    return dict(
        accuracy=accuracy_score(y, pred),
        precision=float(precision),
        recall=float(recall),
        f1=float(f1),
        top3=top_k_accuracy_score(y, p, k=3, labels=labels),
        matrix=confusion_matrix(y, pred, labels=labels).tolist(),
    )


def train():
    start = time.perf_counter()
    x, y, split, vocab, docs, info = data()
    t, v, h = split
    candidates = {
        "Prior": [DummyClassifier(strategy="prior")],
        "Logistic": [LogisticRegression(C=c, random_state=SEED) for c in (0.1, 1)],
        "Tree": [
            DecisionTreeClassifier(max_depth=d, random_state=SEED) for d in (5, 12)
        ],
        "Forest": [
            RandomForestClassifier(n_estimators=120, max_depth=d, random_state=SEED)
            for d in (8, None)
        ],
        "MLP": [
            MLPClassifier((48, 16), alpha=a, max_iter=400, random_state=SEED)
            for a in (0.001, 0.1)
        ],
    }
    results = {}
    models = {}
    for name, choices in candidates.items():
        scores = []
        for m in choices:
            m.fit(x[t], y[t])
            scores.append(metrics(y[v], m.predict_proba(x[v]))["f1"])
        best = choices[np.argmax(scores)]
        models[name] = best
        results[name] = dict(
            validationScores=scores,
            choice=int(np.argmax(scores)),
            iterations=int(np.max(getattr(best, "n_iter_", 0))),
            train=metrics(y[t], best.predict_proba(x[t])),
            validation=metrics(y[v], best.predict_proba(x[v])),
        )
    winner = max(list(results)[1:], key=lambda k: results[k]["validation"]["f1"])
    for name, m in models.items():
        results[name]["test"] = metrics(y[h], m.predict_proba(x[h]))
        print(
            name,
            results[name]["choice"],
            results[name]["iterations"],
            *[
                round(results[name][s]["f1"], 4)
                for s in ("train", "validation", "test")
            ],
        )
    print(info, len(vocab), winner, flush=True)
    m = models[winner]
    rng = np.random.default_rng(SEED)
    importance = {}
    for i, skill in enumerate(vocab):
        samples = np.tile(x[v], (5, 1, 1))
        for sample in samples:
            rng.shuffle(sample[:, i])
        predictions = m.predict_proba(samples.reshape(-1, len(vocab))).reshape(
            5, len(v), 5
        )
        importance[skill] = results[winner]["validation"]["f1"] - float(
            np.mean([metrics(y[v], p)["f1"] for p in predictions])
        )
    meta = dict(
        version="29.3-r1",
        families=families,
        features=len(vocab),
        data=info,
        models=results,
        selected=winner,
        importance=sorted(importance.items(), key=lambda x: -x[1])[:10],
        seconds=time.perf_counter() - start,
    )
    meta["transfer"] = adapt(docs, y, split, metrics)
    if winner != "MLP":
        raise RuntimeError("Review model choice before exporting")
    Path("app/career_metrics.json").write_text(json.dumps(meta, indent=2) + "\n")
    np.savez(
        CACHE / "career.npz",
        vocab=vocab,
        **{f"w{i}": w for i, w in enumerate(m.coefs_)},
        **{f"b{i}": b for i, b in enumerate(m.intercepts_)},
    )
    from app.services.career import predict, weights

    weights.cache_clear()
    np.testing.assert_allclose(predict(x), m.predict_proba(x), atol=1e-9)


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        train()
