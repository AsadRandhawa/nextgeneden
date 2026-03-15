import httpx
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

class EmailService:
    """Service for sending emails using Brevo HTTP API (Production Ready)"""
    
    BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"

    @classmethod
    async def send_verification_code(cls, to_email: str, code: str, username: str) -> bool:
        """
        Send verification code email using Brevo HTTP API (Async)
        This replaces the old SMTP/FastAPI-Mail implementation.
        """
        if not settings.BREVO_API_KEY:
            logger.error("❌ BREVO_API_KEY is not set in environment variables")
            return False

        subject = "Verify Your Email - NxtGenAI"
        
        # HTML email body
        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{
                    font-family: Arial, sans-serif;
                    line-height: 1.6;
                    color: #333;
                }}
                .container {{
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                }}
                .header {{
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    padding: 30px;
                    text-align: center;
                    border-radius: 10px 10px 0 0;
                }}
                .content {{
                    background: #f9fafb;
                    padding: 30px;
                    border-radius: 0 0 10px 10px;
                }}
                .code-box {{
                    background: white;
                    border: 2px dashed #667eea;
                    border-radius: 8px;
                    padding: 20px;
                    text-align: center;
                    margin: 20px 0;
                }}
                .code {{
                    font-size: 32px;
                    font-weight: bold;
                    letter-spacing: 8px;
                    color: #667eea;
                }}
                .footer {{
                    text-align: center;
                    margin-top: 20px;
                    color: #666;
                    font-size: 12px;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Welcome to NxtGenAI!</h1>
                </div>
                <div class="content">
                    <p>Hi <strong>{username}</strong>,</p>
                    <p>Thank you for signing up! Please verify your email address to complete your registration.</p>
                    
                    <div class="code-box">
                        <p style="margin: 0; color: #666; font-size: 14px;">Your verification code is:</p>
                        <div class="code">{code}</div>
                    </div>
                    
                    <p><strong>This code will expire in 10 minutes.</strong></p>
                    <p>If you didn't request this code, please ignore this email.</p>
                    
                    <div class="footer">
                        <p>© 2026 NxtGenAI. All rights reserved.</p>
                    </div>
                </div>
            </div>
        </body>
        </html>
        """

        payload = {
            "sender": {
                "name": settings.BREVO_SENDER_NAME,
                "email": settings.BREVO_SENDER_EMAIL
            },
            "to": [{"email": to_email, "name": username}],
            "subject": subject,
            "htmlContent": html_body
        }

        headers = {
            "api-key": settings.BREVO_API_KEY,
            "content-type": "application/json",
            "accept": "application/json"
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    cls.BREVO_API_URL,
                    json=payload,
                    headers=headers,
                    timeout=10.0
                )
                
                if response.status_code in [200, 201, 202]:
                    logger.info(f"✅ Brevo email sent successfully to {to_email}")
                    return True
                else:
                    logger.error(f"❌ Brevo API failed: {response.status_code} - {response.text}")
                    return False
                    
        except Exception as e:
            logger.error(f"❌ Exception while sending Brevo email to {to_email}: {str(e)}")
            return False

# Clean async function as requested
async def send_verification_email(email: str, token: str) -> bool:
    """
    Stand-alone async function for sending verification email.
    Uses 'token' (code) and a generic greeting.
    """
    return await EmailService.send_verification_code(
        to_email=email,
        code=token,
        username="User"
    )