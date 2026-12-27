from __future__ import annotations

import base64
import io
import re
import zipfile
import xml.etree.ElementTree as ET

from app.schemas import MediaAttachment

TEXT_EXTENSIONS = (
    ".txt", ".md", ".csv", ".json", ".py", ".c", ".cpp", ".h", ".java",
    ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".sql", ".xml", ".yaml", ".yml",
)


def is_native_pdf(media: MediaAttachment) -> bool:
    name = (media.filename or "").lower()
    mime = (media.mime_type or "").lower()
    return mime == "application/pdf" or name.endswith(".pdf")


def _extract_docx_text(raw_bytes: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        if "word/document.xml" not in zf.namelist():
            return ""
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    paragraphs: list[str] = []
    for elem in root.iter():
        if elem.tag.endswith("}p"):
            texts = [t.text for t in elem.iter() if t.tag.endswith("}t") and t.text]
            line = "".join(texts).strip()
            if line:
                paragraphs.append(line)
    return "\n".join(paragraphs)


def _extract_pptx_text(raw_bytes: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        slides = sorted(
            (n for n in zf.namelist() if re.match(r"^ppt/slides/slide\d+\.xml$", n)),
            key=lambda s: int(re.findall(r"\d+", s)[-1]),
        )
        chunks: list[str] = []
        for idx, slide_name in enumerate(slides, start=1):
            root = ET.fromstring(zf.read(slide_name))
            texts = [t.text.strip() for t in root.iter() if t.tag.endswith("}t") and t.text and t.text.strip()]
            if texts:
                chunks.append(f"[Slide {idx}] " + " ".join(texts))
    return "\n".join(chunks)


def extract_document_text(media: MediaAttachment, max_chars: int = 18000) -> str:
    """Safely extract readable text from DOCX, PPTX, TXT, CSV, MD, and source code files."""
    if is_native_pdf(media):
        return ""
    try:
        raw_bytes = base64.b64decode(media.data_base64, validate=False)
    except Exception:
        return ""

    name = (media.filename or "").lower()
    mime = (media.mime_type or "").lower()
    text = ""
    try:
        if name.endswith(".docx") or "wordprocessingml" in mime:
            text = _extract_docx_text(raw_bytes)
        elif name.endswith(".pptx") or "presentationml" in mime:
            text = _extract_pptx_text(raw_bytes)
        elif (
            mime.startswith("text/")
            or mime in ("application/json", "application/javascript", "application/xml")
            or any(name.endswith(ext) for ext in TEXT_EXTENSIONS)
        ):
            text = raw_bytes.decode("utf-8", errors="replace")
    except Exception:
        return ""

    text = re.sub(r"[ \t]+", " ", text).strip()
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) > max_chars:
        text = text[:max_chars] + "\n...[content truncated for length]..."
    return text
