"""Tiny deterministic, fictional evaluation. Never reads personal files."""

import io
import time
import zipfile
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw, ImageFont

from app.core.config import Settings
from app.services.documents import extract
from app.services.nlp import analyze

CASES = [
    (
        "docx",
        "Career history\nSoftware Engineer at North Labs\nSkills\nJS, TS, React, Postgres",
        {"JavaScript", "TypeScript", "React", "PostgreSQL"},
        {"Software Engineer", "North Labs"},
    ),
    (
        "pdf",
        "Employment history\nData Engineer at Cedar Labs\nSkills\nPython, SQL, Docker",
        {"Python", "SQL", "Docker"},
        {"Data Engineer", "Cedar Labs"},
    ),
    (
        "png",
        "Education\nPine University\nSkills\nFigma, Prototyping, HTML",
        {"Figma", "Prototyping", "HTML"},
        {"Pine University"},
    ),
    (
        "jpeg",
        "Skills\nSQL, Excel, Tableau\nExperience\nData Analyst at River Systems",
        {"SQL", "Excel", "Tableau"},
        {"Data Analyst", "River Systems"},
    ),
    (
        "docx",
        "Skills\nsklearn, Python, PyTorch, Airflow\nExperience\nML Engineer at Blue Labs",
        {"scikit-learn", "Python", "PyTorch", "Airflow"},
        {"ML Engineer", "Blue Labs"},
    ),
    (
        "docx",
        "Education\nOak College\nExperience\nWeb Developer at Star Studio\nNo experience with Java. Built REST APIs using Node.js and MongoDB.",
        {"REST API", "Node.js", "MongoDB"},
        {"Oak College", "Web Developer", "Star Studio"},
    ),
]


def fixture(kind, text):
    out = io.BytesIO()
    if kind == "docx":
        with zipfile.ZipFile(out, "w") as z:
            z.writestr(
                "[Content_Types].xml",
                '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
            )
            body = "".join(
                f"<w:p><w:r><w:t>{escape(line)}</w:t></w:r></w:p>"
                for line in text.splitlines()
            )
            z.writestr(
                "word/document.xml",
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
                + body
                + "</w:body></w:document>",
            )
    else:
        image = Image.new("RGB", (1050, 520), "white")
        canvas = ImageDraw.Draw(image)
        for i, line in enumerate(text.splitlines()):
            heading = line in [
                "Employment history",
                "Education",
                "Skills",
                "Experience",
            ]
            canvas.text(
                (45, 30 + i * 76),
                line,
                font=ImageFont.truetype("arial.ttf", 42 if heading else 32),
                fill="#192649",
            )
        image.save(out, format=kind)
    return out.getvalue()


if __name__ == "__main__":
    counts = [[0, 0, 0], [0, 0, 0]]
    times = []
    for kind, text, skills, entities in CASES:
        raw = fixture(kind, text)
        start = time.perf_counter()
        a = analyze(extract(raw, kind, Settings()))
        times.append(time.perf_counter() - start)
        print(kind, round(times[-1], 3), a.sections)
        for j, (types, truth) in enumerate(
            [({"Skill"}, skills), ({"Organization", "Institution", "Role"}, entities)]
        ):
            predicted = {f.value for f in a.findings if f.kind in types}
            counts[j][0] += len(predicted & truth)
            counts[j][1] += len(predicted)
            counts[j][2] += len(truth)
            print("extra", predicted - truth, "miss", truth - predicted)
    for tp, p, t in counts:
        print(tp, p, t, "P R F1", tp / p, tp / t, 2 * tp / (p + t))
    print("completed", len(times), "mean", sum(times) / len(times))
