import io
import math
import re
import statistics
import unicodedata
import zipfile
from functools import lru_cache
from pathlib import PurePosixPath

from defusedxml.ElementTree import fromstring
from PIL import Image, ImageStat

from app.schemas.resume import Document, Line


def require(condition):
    if not condition:
        raise ValueError("Unsupported or unsafe document")


def docx(data, limits):
    require(data.startswith(b"PK\x03\x04"))
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        names = archive.namelist()
        require(
            len(names) <= 300
            and len(set(names)) == len(names)
            and "[Content_Types].xml" in names
        )
        require(sum(i.file_size for i in archive.infolist()) <= 16_000_000)
        for i in archive.infolist():
            name = i.filename.lower()
            require(
                i.compress_type in (0, 8)
                and not i.flag_bits & 1
                and i.file_size <= max(1, i.compress_size) * 150
            )
            require(
                not name.startswith("/")
                and "\\" not in name
                and ":" not in name
                and ".." not in PurePosixPath(name).parts
            )
            require(
                not any(
                    x in name for x in ("vbaproject", "embeddings/", "activex/", ".exe")
                )
            )
        require(archive.getinfo("word/document.xml").file_size <= 2_000_000)
        types = fromstring(archive.read("[Content_Types].xml"))
        require(
            any(
                n.get("ContentType")
                == "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"
                for n in types
            )
        )
        root = fromstring(archive.read("word/document.xml"))
        w = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        require(root.tag == w + "document")
        page = 1
        lines = []
        for p in root.iter(w + "p"):
            for br in p.iter(w + "br"):
                if br.get(w + "type") == "page":
                    page += 1
            require(page <= limits.document_pages)
            lines.append(
                Line(text="".join(t.text or "" for t in p.iter(w + "t")), page=page)
            )
        return Document(
            lines=lines,
            pages=page,
            method="DOCX XML",
            warnings=["DOCX page references use explicit page breaks."],
        )


@lru_cache(maxsize=1)
def reader():
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1, print_verbose=False)


def vision(image, page, limits):
    require(
        max(image.size) <= limits.image_side
        and image.width * image.height <= limits.image_pixels
    )
    image.thumbnail((1700, 2000))
    image = image.convert("RGB")
    rows, _ = reader()(image, use_cls=False)
    boxes = []
    for poly, txt, _ in rows or []:
        x, y = zip(*poly, strict=True)
        box = [max(0, int(min(x))), max(0, int(min(y))), int(max(x)), int(max(y))]
        if box[2] > box[0] and box[3] > box[1]:
            boxes.append((txt, box))
    typical = statistics.median([b[3] - b[1] for _, b in boxes] or [1])
    lines = []
    for txt, b in boxes:
        # Fuse relative type size and local luminance contrast with text later.
        contrast = ImageStat.Stat(image.crop(b).convert("L")).stddev[0]
        prominent = b[3] - b[1] >= 1.18 * typical and contrast > 28
        lines.append(Line(text=txt, page=page, box=b, heading=prominent))
    return lines


def pdf(data, limits):
    import pypdfium2 as pdfium

    require(data.startswith(b"%PDF-") and b"%%EOF" in data[-1024:])
    require(
        not re.search(
            rb"/(?:Encrypt|JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia)\b",
            data,
        )
    )
    with pdfium.PdfDocument(data) as doc:
        require(0 < len(doc) <= limits.document_pages)
        result = Document(lines=[], pages=len(doc), method="PDF text")
        for index in range(len(doc)):
            page = doc[index]
            textpage = page.get_textpage()
            require(textpage.count_chars() <= limits.text_limit)
            text = textpage.get_text_bounded()
            if text.strip():
                result.lines.extend(
                    Line(text=t, page=index + 1) for t in text.splitlines()
                )
            else:
                w, h = page.get_size()
                require(0 < min(w, h) and math.isfinite(max(w, h)))
                scale = min(
                    2,
                    limits.image_side / max(w, h),
                    math.sqrt(limits.image_pixels / (w * h)),
                )
                result.method = "PDF + layout OCR"
                result.warnings.append(
                    f"Page {index + 1} has no text layer. Verify scanned content."
                )
                result.lines.extend(
                    vision(page.render(scale=scale).to_pil(), index + 1, limits)
                )
            page.close()
        return result


def extract(data, kind, limits):
    require(0 < len(data) <= limits.upload_bytes)
    if kind == "docx":
        result = docx(data, limits)
    elif kind == "pdf":
        result = pdf(data, limits)
    else:
        fmt = {"png": "PNG", "jpg": "JPEG", "jpeg": "JPEG"}[kind]
        with Image.open(io.BytesIO(data), formats=[fmt]) as image:
            require(getattr(image, "n_frames", 1) == 1)
            result = Document(
                lines=vision(image, 1, limits),
                pages=1,
                method="Layout OCR",
                warnings=["Verify recognition and reading order, especially columns."],
            )
    for line in result.lines:
        line.text = " ".join(unicodedata.normalize("NFKC", line.text).split())
    result.lines = [line for line in result.lines if line.text]
    require(
        0 < len(result.lines) <= 1200
        and sum(len(line.text) for line in result.lines) <= limits.text_limit
    )
    return result
