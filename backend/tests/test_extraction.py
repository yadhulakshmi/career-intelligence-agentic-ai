import io
import zipfile

import pytest

from app.core.config import Settings
from app.services.documents import extract
from app.services.nlp import analyze
from app.services.taxonomy import normalize
from evaluate import CASES, fixture


@pytest.mark.parametrize("kind,text,skills,entities", CASES[:4])
def test_analysis(kind, text, skills, entities):
    a = analyze(extract(fixture(kind, text), kind, Settings()))
    assert a.sections and a.pages == 1
    assert {f.value for f in a.findings if f.kind == "Skill"} == skills
    if kind != "docx":
        assert any(row.box for row in a.lines)
    if kind == "pdf":
        assert "OCR" in a.method and a.warnings
        assert any(f.method.startswith("MiniLM") for f in a.findings)


def test_ner_and_aliases():
    a = analyze(
        extract(
            fixture(
                "docx",
                "Professional experience\nJava Developer at Atlas Labs\nJS, JavaScript, TS, Postgres, sklearn",
            ),
            "docx",
            Settings(),
        )
    )
    values = [f.value for f in a.findings]
    assert values.count("JavaScript") == 1
    assert {
        "TypeScript",
        "PostgreSQL",
        "scikit-learn",
        "Java Developer",
        "Atlas Labs",
    } <= set(values)
    assert normalize("Angular") != normalize("AngularJS")


def test_digital_pdf_and_page_limit():
    import pypdfium2 as pdfium

    # Small text-layer PDF with standard Helvetica, generated entirely in memory.
    stream = b"BT /F1 18 Tf 50 150 Td (Python and SQL) Tj ET"
    parts = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
    ]
    raw = b"%PDF-1.4\n"
    offsets = []
    for i, part in enumerate(parts, 1):
        offsets.append(len(raw))
        raw += b"%d 0 obj\n" % i + part + b"\nendobj\n"
    start = len(raw)
    raw += b"xref\n0 6\n0000000000 65535 f \n" + b"".join(
        b"%010d 00000 n \n" % offset for offset in offsets
    )
    raw += b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF" % start
    doc = extract(raw, "pdf", Settings())
    assert doc.method == "PDF text" and doc.lines[0].text == "Python and SQL"
    out = io.BytesIO()
    with pdfium.PdfDocument.new() as pages:
        pages.new_page(300, 300)
        pages.new_page(300, 300)
        pages.save(out)
    with pytest.raises(ValueError):
        extract(out.getvalue(), "pdf", Settings(document_pages=1))


@pytest.mark.parametrize(
    "kind,raw",
    [
        ("pdf", b"%PDF- /Encrypt %%EOF"),
        ("png", b"GIF"),
        ("jpeg", b"bad"),
        ("docx", b"wrong"),
    ],
)
def test_malformed(kind, raw):
    with pytest.raises((ValueError, OSError)):
        extract(raw, kind, Settings())


def test_limits():
    with pytest.raises(ValueError):
        extract(b"x" * 1025, "pdf", Settings(upload_bytes=1024))
    with pytest.raises(ValueError):
        extract(fixture("docx", "A" * 520), "docx", Settings(text_limit=500))
    with pytest.raises(ValueError):
        extract(fixture("png", "Data"), "png", Settings(image_side=500))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("../escape", b"bad")
        z.writestr("[Content_Types].xml", b"")
    with pytest.raises(ValueError):
        extract(buf.getvalue(), "docx", Settings())
