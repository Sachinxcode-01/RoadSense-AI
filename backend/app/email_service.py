from __future__ import annotations

import os
import smtplib
from email.message import EmailMessage

import httpx


def deliver_contact_email(
    *,
    message_id: str,
    name: str,
    email: str,
    message: str,
) -> str:
    """Attempt email delivery via Resend or SMTP if configured; otherwise return 'stored'.

    Returns one of: 'emailed-resend', 'emailed-smtp', 'stored', or 'stored-email-failed'.
    """
    to_email = os.environ.get("CONTACT_TO_EMAIL", "").strip()
    from_email = os.environ.get("CONTACT_FROM_EMAIL", "").strip() or "noreply@roadsense-ai.local"
    subject = f"[RoadSense-AI] Feedback from {name}"
    body = (
        f"Message ID: {message_id}\n"
        f"From: {name} <{email}>\n\n"
        f"{message}\n"
    )

    resend_key = os.environ.get("RESEND_API_KEY", "").strip()
    if resend_key and to_email:
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}"},
                json={
                    "from": from_email,
                    "to": [to_email],
                    "reply_to": email,
                    "subject": subject,
                    "text": body,
                },
                timeout=10.0,
            )
            resp.raise_for_status()
            return "emailed-resend"
        except httpx.HTTPError:
            return "stored-email-failed"

    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    if smtp_host and to_email:
        smtp_port = int(os.environ.get("SMTP_PORT", "587"))
        smtp_user = os.environ.get("SMTP_USER", "").strip()
        smtp_pass = os.environ.get("SMTP_PASS", "").strip()
        use_tls = os.environ.get("SMTP_USE_TLS", "true").lower() != "false"
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = from_email
        msg["To"] = to_email
        msg["Reply-To"] = email
        msg.set_content(body)
        try:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=10.0) as server:
                if use_tls:
                    server.starttls()
                if smtp_user and smtp_pass:
                    server.login(smtp_user, smtp_pass)
                server.send_message(msg)
            return "emailed-smtp"
        except OSError:
            return "stored-email-failed"

    return "stored"
