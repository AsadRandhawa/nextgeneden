import fitz  # PyMuPDF
from loguru import logger

def extract_texts_from_pdfs(files: list[bytes], filenames: list[str] | None = None) -> dict:
    """
    Safely extract text from PDFs and detect scanned/unreadable files.

    Args:
        files: List of PDF file bytes.
        filenames: Optional list of filenames (used for logging and reporting).

    Returns:
        {
            "texts": [str],  # extracted text for each file
            "failed_files": [{"name": str, "reason": str}]  # scanned or invalid PDFs
        }
    """
    texts = []
    failed_files = []
    filenames = filenames or [f"file_{i+1}.pdf" for i in range(len(files))]

    for i, (file_data, name) in enumerate(zip(files, filenames)):
        try:
            if not file_data or len(file_data) < 100:
                reason = "Empty or invalid file"
                failed_files.append({"name": name, "reason": reason})
                logger.warning(f"⚠️ {name}: {reason}")
                texts.append("")
                continue

            with fitz.open(stream=file_data, filetype="pdf") as doc:
                if doc.page_count == 0:
                    reason = "No pages in PDF"
                    failed_files.append({"name": name, "reason": reason})
                    logger.warning(f"⚠️ {name}: {reason}")
                    texts.append("")
                    continue

                text = ""
                for page_num, page in enumerate(doc, start=1):
                    try:
                        text += page.get_text("text")
                    except Exception as pe:
                        logger.warning(f"⚠️ {name}: Failed to extract text from page {page_num}: {pe}")

                text = text.strip()
                if not text:
                    # PDF opened but had no extractable text → likely scanned
                    reason = "No extractable text — likely a scanned PDF"
                    failed_files.append({"name": name, "reason": reason})
                    logger.warning(f"⚠️ {name}: {reason}")

                texts.append(text)

        except Exception as e:
            reason = f"Corrupted or unreadable PDF ({e})"
            failed_files.append({"name": name, "reason": reason})
            logger.error(f"❌ {name}: {reason}")
            texts.append("")

    total_ok = len([t for t in texts if t.strip()])
    logger.info(f"📄 Extracted text from {total_ok}/{len(files)} PDF(s)")

    if failed_files:
        failed_names = ", ".join(f["name"] for f in failed_files)
        logger.warning(f"⚠️ {len(failed_files)} PDF(s) had issues: {failed_names}")

    return {"texts": texts, "failed_files": failed_files}
