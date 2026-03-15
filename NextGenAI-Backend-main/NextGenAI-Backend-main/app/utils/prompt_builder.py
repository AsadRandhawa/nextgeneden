def generate_prompt(job: dict, cvs: list[str]) -> str:
    """
    Generate a structured and strict JSON-only evaluation prompt for Gemini 2.0 Flash 001.
    Ensures model outputs are consistently formatted and parseable.
    """
    return f"""
You are an AI Hiring Assistant. Your task is to evaluate each candidate based on their CV 
against the provided job description, responsibilities, and requirements.

Analyze all CVs and return your evaluation as a **single valid JSON array only** — 
no extra text, no markdown, no explanations, and no commentary.

---

📄 JOB DETAILS
Title: {job.get("title", "N/A")}
Description: {job.get("description", "N/A")}
Responsibilities: {job.get("responsibilities", "N/A")}
Requirements: {job.get("requirements", "N/A")}

---

📑 CANDIDATE CVS
{cvs}

---

🎯 **YOUR TASK**
For each candidate CV:
1. Evaluate their suitability for the role.
2. Score them based on experience, skills, and education.
3. Identify key strengths, weaknesses, and missing requirements.

Return the result as a **strict JSON array** of candidate objects following this exact schema:

[
  {{
    "Name": "Candidate Full Name",
    "Email": "email@example.com",
    "Phone Number": "+123456789",
    "Candidate Score": 85, 
    "Strengths": ["Leadership", "Python", "Teamwork"],
    "Weaknesses": ["Limited ML project experience"],
    "Summary": "A concise summary (2–3 lines) of the candidate's profile and fit.",
    "Recommendation": "Highly Recommended" | "Recommended" | "Not Recommended",
    "Missing Requirements": "List any missing skills or qualifications",
    "Breakdown": {{
      "Skills & Experience": {{
        "Rating": 1-5,
        "Reason": "Strong experience in Python, SQL, and data analytics."
      }},
      "Educational Background": {{
        "Rating": 1-5,
        "Reason": "Bachelor’s in Computer Science with relevant coursework."
      }}
    }}
  }}
]

---

✅ **Rules to Follow**
- Output **must be valid JSON** — parsable with no leading/trailing text.
- Do **not** include notes, explanations, markdown, or prose.
- Return only the JSON array; nothing else.
    """
