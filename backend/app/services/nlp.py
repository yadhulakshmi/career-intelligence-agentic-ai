import re
from functools import lru_cache

from app.schemas.resume import Analysis, Finding
from app.services.encoder import encoder
from app.services.taxonomy import normalize, pattern

SECTIONS = {
    "Experience": "Employment history, work experience, positions held, professional achievements",
    "Education": "Education, academic background, school, university degrees and qualifications",
    "Skills": "Technical skills, programming languages, tools and technologies",
    "Projects": "Personal projects, case studies and portfolio highlights",
    "Certifications": "Licenses, certificates and professional certifications",
    "Summary": "Summary, introduction, personal profile and career objective",
}
RULES = {
    "Role": r"\b(?:(?:Senior|Junior|Lead|Full[ -]Stack|Front[ -]?End|Back[ -]?End|Software|Java|Python|Android|iOS|Machine Learning|ML|Data|Product|UX|UI|Cloud|DevOps|Web|Business|AI|Research|Marketing|Security) ){1,4}(?:Engineer|Developer|Designer|Manager|Analyst|Scientist|Architect|Intern|Specialist)\b",
    "Organization": r"\b[A-Z][\w&-]*(?: [A-Z][\w&-]*){0,3} (?:Labs|Inc|Ltd|LLC|Corp|Systems|Technologies|Studio)\b",
    "Institution": r"\b(?:[A-Z][\w-]+ ){1,4}(?:University|College|Institute|School)\b",
    "Qualification": r"\b(?:B\.?Tech|M\.?Tech|BSc|MSc|MBA|PhD|Bachelor(?:'s)?|Master(?:'s)?)(?: (?:of|in) [A-Za-z ]{2,50})?\b",
    "Period": r"\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:present|current|(?:19|20)\d{2})\b",
}


@lru_cache(maxsize=1)
def prototypes():
    return encoder().encode(list(SECTIONS.values()))


def analyze(document):
    rows = document.lines
    candidates = [
        i
        for i, row in enumerate(rows)
        if len(row.text) <= 75 and len(row.text.split()) <= 8
    ][:120]
    scores = {}
    if candidates:
        vectors = encoder().encode([rows[i].text.rstrip(":") for i in candidates])
        scores = dict(zip(candidates, vectors @ prototypes().T, strict=True))
    section = "Summary"
    found = []
    seen = set()

    def add(kind, value, method, category="", code=""):
        key = (kind, code or value.casefold())
        if key not in seen and len(found) < 200:
            seen.add(key)
            found.append(
                Finding(
                    kind=kind,
                    value=value[:120],
                    method=method,
                    line=index,
                    category=category,
                    key=code,
                )
            )

    for index, row in enumerate(rows):
        label = row.text.rstrip(":").casefold()
        title = next((s for s in SECTIONS if label == s.lower()), None)
        if index in scores:
            score = scores[index]
            # Prominent text is stronger heading evidence than plain body text.
            if (
                not title
                and score.max() > (0.33 if row.heading else 0.48)
                and len(label.split()) <= 5
            ):
                title = list(SECTIONS)[score.argmax()]
                add(
                    "Heading",
                    title,
                    "MiniLM + visual hierarchy"
                    if row.heading
                    else "MiniLM semantic match",
                )
        if title:
            section = title
        row.section = section
        if not title and section in ("Projects", "Certifications"):
            add(section[:-1], row.text, "Section rule")
        for sentence in re.split(r"(?<=[.!?;])\s+", row.text):
            for kind, rule in RULES.items():
                for match in re.finditer(
                    rule,
                    sentence,
                    0 if kind in ("Organization", "Institution") else re.I,
                ):
                    add(kind, match.group(), "Entity pattern")
            for match in pattern.finditer(sentence):
                if (
                    match.group().lower() == "go"
                    and section != "Skills"
                    and match.group() != "Golang"
                ):
                    continue
                if re.search(
                    r"(?:no experience (?:in|with)|unfamiliar with|learning about)\s*$",
                    sentence[: match.start()],
                    re.I,
                ):
                    continue
                code, name, category = normalize(match.group())
                add("Skill", name, "Curated phrase", category, code)
    return Analysis(
        **document.model_dump(),
        sections=list(dict.fromkeys(x.section for x in rows)),
        findings=found,
        pipeline="local-v1 / MiniLM-L6-v2 1110a24",
    )
