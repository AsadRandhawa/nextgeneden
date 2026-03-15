from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Form,
    status,
)
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.dashboard import Dashboard
from app.models.job import Job
from app.models.candidate import Candidate
from app.models.user import User
from app.schemas.cv_agent import DashboardOut, CandidateOut
from app.services.cv_graph import build_cv_graph
from app.utils.security import get_current_user
from app.utils.security_helper import SecurityHelper
from app.services.subscription_service import SubscriptionService
from app.services.credit_service import CreditService
from loguru import logger
from typing import List
import traceback

router = APIRouter(prefix="/cv-agent", tags=["CV Agent"])

@router.post("/create", response_model=DashboardOut)
async def create_cv_dashboard(
    job_title: str = Form(...),
    job_description: str = Form(...),
    responsibilities: str = Form(...),
    requirements: str = Form(...),
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new CV dashboard, extract CV text, and run the Gemini-based LangGraph pipeline.
    """
    try:
        # --- Step 0: Sanitize inputs — highest risk route (raw form fields into AI) ---
        job_title = SecurityHelper.sanitize(
            job_title,
            field_name="job_title",
            max_length=SecurityHelper.MAX_LENGTH_SHORT
        )
        job_description = SecurityHelper.sanitize(
            job_description,
            field_name="job_description",
            max_length=SecurityHelper.MAX_LENGTH_LONG
        )
        responsibilities = SecurityHelper.sanitize(
            responsibilities,
            field_name="responsibilities",
            max_length=SecurityHelper.MAX_LENGTH_LONG
        )
        requirements = SecurityHelper.sanitize(
            requirements,
            field_name="requirements",
            max_length=SecurityHelper.MAX_LENGTH_LONG
        )

        # --- Step 1: Check credits ---
        CreditService.check_credits(current_user, cost=5)

        # --- Step 1: Create job entry ---
        job = Job(
            user_id=current_user.id,
            job_title=job_title,
            job_description=job_description,
        )
        db.add(job)
        db.commit()
        db.refresh(job)

        # --- Step 2: Create dashboard entry ---
        dashboard = Dashboard(
            user_id=current_user.id,
            job_id=job.id,
            title=f"{job_title} Screening",
        )
        db.add(dashboard)
        db.commit()
        db.refresh(dashboard)

        # --- Step 3: Read uploaded files ---
        file_bytes = []
        file_names = []
        try:
            file_bytes = [await f.read() for f in files]
            file_names = [f.filename or f"file_{i+1}.pdf" for i, f in enumerate(files)]
            logger.info(f"📄 Received {len(file_bytes)} CV files for User {current_user.id}")

        except Exception as e:
            logger.error(f"❌ Failed to read uploaded files: {e}")
            raise HTTPException(status_code=500, detail="Failed to read uploaded files")

        # --- Step 4: Prepare job data ---
        job_data = {
            "title": job_title,
            "description": job_description,
            "responsibilities": responsibilities,
            "requirements": requirements,
        }

        # --- Step 5: Run LangGraph AI pipeline ---
        graph = build_cv_graph()
        try:
            result_state = graph.invoke({
                "files": file_bytes,
                "filenames": file_names,
                "job": job_data,
                "db": db,
                "dashboard": dashboard,
            })

            status_code = result_state.get("status")
            
            if status_code == "missing_api_key":
                msg = "Server configuration error: Google API Key is missing."
                logger.error(f"❌ {msg}")
                db.rollback()
                raise HTTPException(status_code=500, detail=msg)

            if status_code in ("error", "invalid_pdfs"):
                msg = "AI processing failed. Some or all PDFs could not be processed."
                logger.error(f"❌ {msg}")
                db.rollback()
                raise HTTPException(status_code=400, detail=msg)

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"❌ LangGraph processing failed: {e}")
            db.rollback()
            raise HTTPException(status_code=500, detail=f"AI processing failed: {str(e)}")

        # --- Step 5.5: Deduct credits on success ---
        remaining = CreditService.deduct_credits(str(current_user.id), cost=5, db=db, reason="cv_agent_create")

        # --- Step 6: Update dashboard summary ---
        db.refresh(dashboard)
        failed_files = result_state.get("failed_files", [])
        total_candidates = dashboard.total_candidates or 0
        
        parts = [
            f"Uploaded {len(file_bytes)} CV(s).",
            f"Processed {total_candidates} candidate(s) successfully.",
        ]

        if failed_files:
            scanned = [f["name"] for f in failed_files if "No extractable text" in f["reason"]]
            if scanned:
                parts.append(f"⚠️ {len(scanned)} file(s) were unreadable (likely scanned).")

        dashboard.summary = " ".join(parts)
        db.commit()
        db.refresh(dashboard)
        
        # Add remaining credits to response
        dashboard_dict = {
            "id": dashboard.id,
            "title": dashboard.title,
            "summary": dashboard.summary,
            "total_candidates": dashboard.total_candidates,
            "avg_score": dashboard.avg_score,
            "job_id": dashboard.job_id,
            "user_id": dashboard.user_id,
            "created_at": dashboard.created_at,
            "remaining": remaining,
        }
        return DashboardOut(**dashboard_dict)

    except HTTPException:
        raise
    except Exception as e:
        error_trace = traceback.format_exc()
        logger.error(f"❌ CRITICAL ERROR in create_cv_dashboard:\n{error_trace}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

@router.get("/dashboards", response_model=List[DashboardOut])
def get_cv_dashboards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Dashboard)
        .filter(Dashboard.user_id == current_user.id)
        .order_by(Dashboard.created_at.desc())
        .all()
    )

@router.get("/candidates/{dashboard_id}", response_model=List[CandidateOut])
def get_candidates(
    dashboard_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Ensure user owns the dashboard
    dashboard = db.query(Dashboard).filter(
        Dashboard.id == dashboard_id, Dashboard.user_id == current_user.id
    ).first()
    
    if not dashboard:
        raise HTTPException(status_code=404, detail="Dashboard not found")
        
    return db.query(Candidate).filter(Candidate.dashboard_id == dashboard_id).all()

@router.delete("/dashboards/{dashboard_id}")
def delete_cv_dashboard(
    dashboard_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dashboard = db.query(Dashboard).filter(
        Dashboard.id == dashboard_id, Dashboard.user_id == current_user.id
    ).first()

    if not dashboard:
        raise HTTPException(status_code=404, detail="Dashboard not found")

    db.delete(dashboard)
    db.commit()
    return {"message": "Dashboard deleted successfully"}