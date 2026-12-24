"""Original curated vocabulary. The first alias is the display name."""

import re
import unicodedata

from fastapi import HTTPException

GROUPS = {
    "Languages": "Python|JavaScript:JS|TypeScript:TS|Java|SQL|C++|C#|Go:Golang|Rust|Kotlin|Scala|Ruby|PHP|Swift|HTML:HTML5|CSS:CSS3|Sass:SCSS",
    "Frameworks": "React:React.js:ReactJS|Angular|AngularJS|Vue.js:Vue:VueJS|Node.js:NodeJS|Next.js:NextJS|Express.js:ExpressJS|FastAPI|Django|Flask|Spring Boot|.NET|Tailwind CSS:Tailwind",
    "Data & AI": "PostgreSQL:Postgres|MongoDB|MySQL|Redis|SQLite|Tableau|Power BI:PowerBI|Excel|pandas|NumPy|scikit-learn:sklearn|PyTorch|TensorFlow|Keras|Machine Learning:ML|Deep Learning|NLP:Natural Language Processing|Computer Vision|OpenCV|Spark|Data Analysis|LLM:LLMs",
    "Cloud & tools": "Docker|Kubernetes:K8s|AWS:Amazon Web Services|Azure|Google Cloud:GCP|Terraform|Git|GitHub|Linux|CI/CD|Jenkins|Kafka|GraphQL|REST API:REST APIs|Jira|Postman",
    "Industry tools": "AutoCAD|MATLAB|SolidWorks|ArcGIS|Salesforce|Illustrator|InDesign|After Effects|Blender|Revit|SAS|SPSS|SAP|SQL Server|QuickBooks|PowerPoint|Microsoft Word|Microsoft Access",
    "Design": "Figma|Sketch|Adobe XD|Photoshop|Product Design|User Research|Prototyping|Wireframing|UX Design|UI Design|Design Systems",
    "Collaboration": "Leadership|Communication|Project Management|Scrum|Agile|Mentoring|Teamwork",
}


def key(name):
    return " ".join(unicodedata.normalize("NFKC", name).casefold().split())


aliases = {}
for category, entries in GROUPS.items():
    for entry in entries.split("|"):
        name, *others = entry.split(":")
        for alias in [name, *others]:
            aliases[key(alias)] = (name, category)
pattern = re.compile(
    r"(?<![\w+#])(?:"
    + "|".join(map(re.escape, sorted(aliases, key=len, reverse=True)))
    + r")(?![\w+#])",
    re.I,
)


def normalize(name):
    label, category = aliases.get(key(name), (name.strip(), "Other"))
    return key(label).replace(" ", "-"), label, category


def inventory(items, previous):
    known = {normalize(s["name"])[0]: s.get("source") for s in previous}
    result = {}
    for s in items:
        code, name, category = normalize(s.name)
        if not code or code in result or len(code) > 120:
            raise HTTPException(409)
        source = known.get(code)
        result[code] = s.model_copy(
            update={
                "key": code,
                "name": name,
                "source": source,
                "category": category
                if category != "Other" and s.category == "Other"
                else s.category,
            }
        )
    return list(result.values())
