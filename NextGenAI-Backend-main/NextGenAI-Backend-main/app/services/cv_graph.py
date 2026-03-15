from dotenv import load_dotenv
import os
import warnings
import logging
from langgraph.graph import StateGraph
from langchain_google_genai import ChatGoogleGenerativeAI  # ✅ Gemini models
from typing import TypedDict, Any
import re, json
from app.utils.pdf_utils import extract_texts_from_pdfs
from app.utils.prompt_builder import generate_prompt
from loguru import logger
from app.core.config import settings

# Load environment variables
load_dotenv()

# Set gRPC environment variables
os.environ.setdefault("GRPC_VERBOSITY", "ERROR")
os.environ.setdefault("GRPC_LOG_SEVERITY_LEVEL", "ERROR")
os.environ.setdefault("GRPC_TRACE", "")
os.environ.setdefault("ABSL_LOG_SEVERITY", "ERROR")
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
os.environ["GRPC_VERBOSITY"] = "NONE"

# Suppress Python warnings
warnings.filterwarnings("ignore")

# Configure logging
logging.getLogger("grpc").setLevel(logging.ERROR)
logging.getLogger("absl").setLevel(logging.ERROR)
logging.getLogger("google").setLevel(logging.ERROR)

class CVScreeningState(TypedDict, total=False):
    files: list[bytes]
    filenames: list[str]
    job: dict
    db: Any
    dashboard: Any
    cv_texts: list[str]
    results: list[dict]
    failed_files: list[dict]
    status: str

def build_cv_graph():
    graph = StateGraph(state_schema=CVScreeningState)

    def safe_json_parse(response_text: str):
        try:
            match = re.search(r"\[.*\]|\{.*\}", response_text, re.DOTALL)
            if match:
                return json.loads(match.group(0))
            logger.warning("⚠️ No JSON block detected in Gemini output.")
            return []
        except Exception as e:
            logger.error(f"❌ JSON parsing failed: {e}")
            return []

    def extract_texts(state: CVScreeningState) -> CVScreeningState:
        logger.info("📄 Extracting text from CVs...")
        try:
            pdf_files = state["files"]
            filenames = state.get("filenames", [])

            result = extract_texts_from_pdfs(pdf_files, filenames)
            cv_texts = result["texts"]
            failed = result["failed_files"]

            total_ok = len([t for t in cv_texts if t.strip()])
            logger.info(f"✅ Extracted {total_ok}/{len(pdf_files)} texts, {len(failed)} failed.")

            return {
                "cv_texts": cv_texts,
                "failed_files": failed,
                "filenames": filenames,
                "status": "completed" if total_ok > 0 else "invalid_pdfs",
            }

        except Exception as e:
            logger.error(f"❌ PDF extraction failed: {e}")
            return {"cv_texts": [], "failed_files": [], "status": "error"}

    def evaluate(state: CVScreeningState) -> CVScreeningState:
        logger.info("🤖 Evaluating candidates using Gemini 2.0 Flash 001…")

        job = state.get("job", {})
        cvs = state.get("cv_texts", [])
        filenames = state.get("filenames", [])
        prompt = generate_prompt(job, cvs)

        api_key = settings.GOOGLE_API_KEY
        if not api_key:
            logger.error("❌ GOOGLE_API_KEY not found in environment.")
            return {"results": [], "status": "missing_api_key"}

        try:
            llm = ChatGoogleGenerativeAI(
                model="gemini-2.0-flash-001",
                temperature=0.2,
                google_api_key=api_key,
            )
            response = llm.invoke(prompt)
            text = getattr(response, "content", None) or getattr(response, "text", "")
            logger.debug(f"🧠 Raw Gemini output:\n{text[:500]}...")
            result_json = safe_json_parse(text)

            skipped_files = []
            if result_json:
                for name, text_content in zip(filenames, cvs):
                    if not text_content.strip():
                        continue
                    found = any(c.get("Name") and c["Name"].lower() in text_content.lower() for c in result_json)
                    if not found:
                        skipped_files.append({"name": name, "reason": "Gemini produced no candidate data"})
                logger.info(f"✅ Parsed {len(result_json)} candidate(s) from Gemini output.")
            else:
                skipped_files = [{"name": name, "reason": "Gemini returned no output"} for name in filenames]
                logger.warning("⚠️ Gemini returned no valid candidates.")

        except Exception as e:
            logger.error(f"❌ Gemini evaluation failed: {e}")
            return {"results": [], "skipped_files": filenames, "status": "graceful_fail"}

        return {"results": result_json, "skipped_files": skipped_files, "status": "completed"}
    
    def save_results(state: CVScreeningState) -> CVScreeningState:
        logger.info("💾 Saving candidates to database...")

        db = state["db"]
        dashboard = state["dashboard"]
        candidates = state.get("results", [])

        from app.models.candidate import Candidate
        from sqlalchemy.exc import IntegrityError

        existing_emails = {
            c.email.lower() for c in db.query(Candidate.email).filter_by(dashboard_id=dashboard.id)
        }

        total_score = 0
        added_count = 0
        seen_in_batch = set()

        for c in candidates:
            email = c.get("Email")
            if not email:
                continue

            email_key = email.lower().strip()
            if email_key in existing_emails or email_key in seen_in_batch:
                continue

            seen_in_batch.add(email_key)

            try:
                candidate = Candidate(
                    dashboard_id=dashboard.id,
                    full_name=c.get("Name", "N/A"),
                    email=email,
                    phone_number=c.get("Phone Number"),
                    ai_score=c.get("Candidate Score", 0),
                    strengths=", ".join(c.get("Strengths", [])),
                    weaknesses=", ".join(c.get("Weaknesses", [])),
                    summary=c.get("Summary", ""),
                    recommendation=c.get("Recommendation", ""),
                    missing_requirements = (
                        ", ".join(c["Missing Requirements"]) if isinstance(c.get("Missing Requirements"), list)
                        else c.get("Missing Requirements", "")
                    ),
                    breakdown_skills_experience_rating=c.get("Breakdown", {})
                        .get("Skills & Experience", {}).get("Rating", 0),
                    breakdown_skills_experience_reason=c.get("Breakdown", {})
                        .get("Skills & Experience", {}).get("Reason", ""),
                    breakdown_education_rating=c.get("Breakdown", {})
                        .get("Educational Background", {}).get("Rating", 0),
                    breakdown_education_reason=c.get("Breakdown", {})
                        .get("Educational Background", {}).get("Reason", ""),
                )

                db.add(candidate)
                total_score += candidate.ai_score
                added_count += 1

            except Exception as e:
                logger.warning(f"⚠️ Skipped candidate {email}: {e}")

        if added_count > 0:
            dashboard.total_candidates = (dashboard.total_candidates or 0) + added_count
            dashboard.avg_score = round(
                total_score / added_count if added_count else dashboard.avg_score or 0, 1
            )

        try:
            db.commit()
            logger.info(f"✅ Saved {added_count} new candidate(s) for dashboard {dashboard.id}")
        except IntegrityError as e:
            db.rollback()
            logger.error(f"❌ Commit failed due to duplicate: {e}")
            return {"status": "error"}

        return {"status": "completed"}

    graph.add_node("extract_texts", extract_texts)
    graph.add_node("evaluate", evaluate)
    graph.add_node("save_results", save_results)

    graph.add_edge("__start__", "extract_texts")
    graph.add_edge("extract_texts", "evaluate")
    graph.add_edge("evaluate", "save_results")
    graph.add_edge("save_results", "__end__")

    compiled = graph.compile()
    logger.info("✅ CV screening graph compiled successfully.")
    return compiled
