"""
Email Service — async transactional email via aiosmtplib.

Public interface: send_reset_email(to_email, reset_token)
All SMTP configuration is read from settings (sourced from .env).
TLS vs STARTTLS is inferred from the configured port:
  465 → implicit TLS (use_tls=True)
  587 → STARTTLS upgrade (start_tls=True)
"""
from __future__ import annotations
import aiosmtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.core.config import settings


async def send_reset_email(to_email: str, reset_token: str) -> None:
    """Send a password reset email containing the signed token link."""
    reset_url = f"{settings.FRONTEND_URL}/auth/reset-password?token={reset_token}"

    # ── Plain-text fallback ───────────────────────────────────────────────
    # Always include a plain-text part for email clients that don't render HTML.
    text_body = f"""\
You requested a password reset for your CodeLabX account.

Click the link below to set a new password. This link expires in 30 minutes.

{reset_url}

If you did not request this, you can safely ignore this email.
Your password will not change until you use the link above.
"""

    # ── HTML body ─────────────────────────────────────────────────────────
    html_body = f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#0f1117;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:480px;background:#1a1d27;border:1px solid #2a2d3a;border-radius:12px;padding:40px 36px;">
          <tr>
            <td>
              <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#f0f0f0;">
                Reset your password
              </h1>
              <p style="margin:0 0 24px;font-size:14px;color:#8b8fa8;">
                CodeLabX
              </p>
              <p style="margin:0 0 24px;font-size:14px;color:#c0c4d6;line-height:1.6;">
                You requested a password reset. Click the button below to set a new password.
                This link expires in <strong style="color:#f0f0f0;">30 minutes</strong>.
              </p>
              <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                <tr>
                  <td style="border-radius:8px;background:#6c63ff;">
                    <a href="{reset_url}"
                       style="display:inline-block;padding:12px 28px;font-size:14px;font-weight:600;color:#fff;text-decoration:none;border-radius:8px;">
                      Reset password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;color:#6b6f82;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 28px;font-size:12px;color:#6c63ff;word-break:break-all;">
                {reset_url}
              </p>
              <p style="margin:0;font-size:12px;color:#6b6f82;line-height:1.6;">
                If you did not request a password reset, you can safely ignore this email.
                Your password will not change.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

    # ── Assemble MIME message ─────────────────────────────────────────────
    # "alternative" subtype: mail clients pick the best part they can render.
    # Attach plain-text first, HTML second — clients prefer the last part.
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Reset your CodeLabX password"
    msg["From"]    = settings.SMTP_FROM
    msg["To"]      = to_email
    msg.attach(MIMEText(text_body, "plain"))
    msg.attach(MIMEText(html_body, "html"))

    await aiosmtplib.send(
        msg,
        hostname  = settings.SMTP_HOST,
        port      = settings.SMTP_PORT,
        username  = settings.SMTP_USER,
        password  = settings.SMTP_PASSWORD,
        use_tls   = settings.SMTP_PORT == 465,
        start_tls = settings.SMTP_PORT == 587,
    )
