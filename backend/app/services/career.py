import json
import re
from functools import lru_cache
from pathlib import Path

import numpy as np

from .encoder import ROOT, encoder
from .taxonomy import normalize, pattern

META = json.loads((Path(__file__).parents[1] / "career_metrics.json").read_text())
# Editorial examples. Families follow SOC, tool requirements are our own.
ROLES = [
    ("15", "Web Developer", "JavaScript HTML CSS", "React TypeScript Git"),
    ("15", "Data Scientist", "Python SQL Machine-Learning", "pandas NumPy TensorFlow"),
    ("15", "Business Intelligence Analyst", "SQL Excel Tableau", "Power-BI Python"),
    ("15", "Database Administrator", "SQL Linux PostgreSQL", "AWS MongoDB"),
    ("15", "Interface Designer", "Figma Prototyping UI-Design", "CSS User-Research"),
    ("13", "Market Research Analyst", "Excel Data-Analysis", "SPSS Tableau"),
    ("13", "Financial Analyst", "Excel SQL", "Power-BI SAP"),
    ("17", "Civil Engineer", "AutoCAD Revit", "Excel ArcGIS"),
    ("17", "Mechanical Engineer", "SolidWorks AutoCAD", "MATLAB Python"),
    ("19", "Environmental Scientist", "ArcGIS Data-Analysis", "Python Excel"),
    ("19", "Research Scientist", "Python MATLAB", "SAS Machine-Learning"),
    ("27", "Graphic Designer", "Illustrator Photoshop", "InDesign Figma"),
    ("27", "Effects Artist", "After-Effects Blender", "Photoshop"),
]


@lru_cache(maxsize=1)
def weights():
    with np.load(ROOT / "career.npz", allow_pickle=False) as archive:
        return dict(archive)


def predict(x):
    w = weights()
    for i in range(3):
        x = x @ w[f"w{i}"] + w[f"b{i}"]
        if i < 2:
            x = np.maximum(x, 0)
    z = np.exp(x - x.max(1, keepdims=True))
    return z / z.sum(1, keepdims=True)


def recommend(items):
    known = {normalize(s["name"])[1] for s in items}
    vocab = weights()["vocab"].tolist()
    inputs = sorted(s for s in known if s.lower() in vocab)
    x = np.zeros((1 + len(inputs), len(vocab)))
    for i, s in enumerate(inputs):
        j = vocab.index(s.lower())
        x[:, j] = 1
        x[i + 1, j] = 0
    p = predict(x)
    roles = []
    for code, title, a, b in ROLES:
        k = list(META["families"]).index(code)
        required, preferred = [
            [s.replace("-", " ") for s in group.split()] for group in (a, b)
        ]
        coverage = (
            2 * len(known.intersection(required)) + len(known.intersection(preferred))
        ) / (2 * len(required) + len(preferred))
        family = float(p[0, k]) if inputs else None
        roles.append(
            dict(
                title=title,
                family=META["families"][code],
                required=required,
                preferred=preferred,
                coverage=coverage,
                signal=family,
                rank=0.65 * coverage + 0.35 * (family or 0),
                effects={s: float(p[0, k] - p[i + 1, k]) for i, s in enumerate(inputs)},
            )
        )
    roles.sort(key=lambda r: -r["rank"])
    return dict(
        roles=roles,
        inputs=inputs,
        ignored=sorted(known - set(inputs)),
        top=[r["title"] for r in roles if r["coverage"]][:3],
    )


def parse(text):
    groups = [set(), set()]
    section = 0
    for part in re.split(
        r"(?i)(\b(?:preferred|optional|nice[- ]to[- ]have|bonus|required|essential|must[- ]have|requirements)\b)",
        text,
    ):
        if part.lower() in (
            "required",
            "essential",
            "must have",
            "must-have",
            "requirements",
        ):
            section = 0
        elif part.lower() in (
            "preferred",
            "optional",
            "nice to have",
            "nice-to-have",
            "bonus",
        ):
            section = 1
        else:
            groups[section].update(normalize(m[0])[1] for m in pattern.finditer(part))
    return sorted(groups[0]), sorted(groups[1] - groups[0])


def chunks(text):
    words = text.split()
    return [" ".join(words[i : i + 28]) for i in range(0, min(560, len(words)), 28)]


def analyze(text, items, lines):
    required, preferred = parse(text)
    terms = required + preferred
    known = sorted({normalize(s["name"])[1] for s in items})
    evidence = {}
    for line in lines:
        for m in pattern.finditer(line):
            name = normalize(m[0])[1]
            if name in terms:
                evidence.setdefault(name, line[max(0, m.start() - 70) : m.end() + 80])
    neighbors = {}
    similarity = None
    source = chunks(" ".join(known) + " " + " ".join(lines))
    if source:
        job = chunks(text)
        vectors = encoder().encode(source + job + known + terms)
        a, b, c, d = np.split(
            vectors,
            [len(source), len(source) + len(job), len(source) + len(job) + len(known)],
        )

        def unit(v):
            avg = v.mean(0)
            return avg / max(np.linalg.norm(avg), 1e-8)

        similarity = float(unit(a) @ unit(b))
        if known:
            for term, row in zip(terms, d @ c.T):
                if term not in known:
                    neighbors[term] = [known[row.argmax()], float(row.max())]
    return dict(
        required=required,
        preferred=preferred,
        matched=sorted(set(terms) & set(known)),
        neighbors=neighbors,
        evidence=evidence,
        similarity=similarity,
    )


def gaps(items, required, preferred):
    levels = {normalize(i["name"])[1]: i["level"] for i in items}
    return dict(
        existing={s: levels[s] for s in required + preferred if s in levels},
        missingRequired=[s for s in required if s not in levels],
        missingPreferred=[s for s in preferred if s not in levels],
    )
