import os
import re
import hmac
import hashlib
import secrets
import smtplib
import ipaddress
from pathlib import Path
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Response, Request
from pydantic import BaseModel, EmailStr

from database import get_connection
import json
import urllib.parse
import urllib.request
import urllib.error

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

router = APIRouter(prefix="/api/auth", tags=["Email Authentication"])

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
OTP_SECRET = os.getenv("OTP_SECRET")
TURNSTILE_SECRET_KEY = os.getenv("TURNSTILE_SECRET_KEY")
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

SESSION_COOKIE = "musica_session"
OTP_EXPIRY = 5
MAX_ATTEMPTS = 5
RESEND_COOLDOWN = 60


# --------------------------------------------------
# CLOUDFLARE TURNSTILE CAPTCHA
# --------------------------------------------------

def verify_turnstile(token: str):

    if not TURNSTILE_SECRET_KEY:
        raise HTTPException(
            503,
            "CAPTCHA verification is not configured on the server."
        )

    if not token or len(token) > 2048:
        raise HTTPException(
            400,
            "Please complete the CAPTCHA verification."
        )

    payload = urllib.parse.urlencode({
        "secret": TURNSTILE_SECRET_KEY,
        "response": token
    }).encode("utf-8")

    request = urllib.request.Request(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        data=payload,
        headers={
            "Content-Type": "application/x-www-form-urlencoded"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            result = json.loads(response.read().decode("utf-8"))

    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        raise HTTPException(
            503,
            "CAPTCHA verification service is temporarily unavailable."
        )

    if not result.get("success"):
        print("TURNSTILE ERROR:", result.get("error-codes"))

        raise HTTPException(
            400,
            "CAPTCHA verification failed. Please try again."
        )

    return True


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    captcha_token: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False
    captcha_token: str


class VerifyRequest(BaseModel):
    challenge_id: str
    code: str
    remember_me: bool = False


class ResendRequest(BaseModel):
    challenge_id: str


class ChangeEmailRequest(BaseModel):
    challenge_id: str
    email: EmailStr


class ForgotPasswordRequest(BaseModel):
    email: EmailStr
    captcha_token: str


class ResetPasswordRequest(BaseModel):
    challenge_id: str
    code: str
    new_password: str


# --------------------------------------------------
# PASSWORD SECURITY
# --------------------------------------------------

def hash_password(password):

    salt = secrets.token_bytes(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode(),
        salt,
        600000
    )

    return salt.hex() + "$" + password_hash.hex()


def verify_password(password, stored_hash):

    try:
        salt_hex, original_hash = stored_hash.split("$")

        calculated = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode(),
            bytes.fromhex(salt_hex),
            600000
        )

        return hmac.compare_digest(
            calculated.hex(),
            original_hash
        )

    except (ValueError, TypeError):
        return False


# --------------------------------------------------
# OTP SECURITY
# --------------------------------------------------

def hash_otp(challenge_id, code):

    if not OTP_SECRET:
        raise RuntimeError("OTP_SECRET is missing from .env")

    message = f"{challenge_id}:{code}".encode()

    return hmac.new(
        OTP_SECRET.encode(),
        message,
        hashlib.sha256
    ).hexdigest()


def send_otp_email(email, code, purpose):

    if purpose == "signup":
        subject = "Your MUSICA email verification code"

    elif purpose == "login":
        subject = "Your MUSICA login verification code"

    elif purpose == "reset":
        subject = "Reset your MUSICA password"

    else:
        subject = "Your MUSICA verification code"

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = SMTP_EMAIL
    message["To"] = email

    message.set_content(f"""
Hello,

Your MUSICA verification code is: {code}

This code expires in {OTP_EXPIRY} minutes.

If you did not request this code, ignore this email.

MUSICA Security Team
""")

    message.add_alternative(f"""
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
</head>
<body style="margin:0; padding:35px 15px;
background-color:#100d1c;
font-family:Arial,sans-serif;">

<div style="max-width:480px; margin:auto;
background:#211a35; border-radius:18px;
padding:35px 25px; text-align:center;
color:#ffffff;">

    <h1 style="color:#c4a5ff;
    font-size:34px; letter-spacing:4px;">
        MUSICA
    </h1>

    <p style="color:#b9a9d5; font-size:13px;">
        YOUR MUSIC. YOUR WORLD.
    </p>

    <div style="height:1px;
    background:#44345f; margin:25px 0;">
    </div>

    <h2 style="font-size:22px;">
        Your verification code
    </h2>

    <p style="color:#c5bdd5; font-size:14px;">
        Use the code below to continue with MUSICA.
    </p>

    <div style="background:#302447;
    border:1px solid #7554a5;
    border-radius:12px; padding:20px;
    margin:25px 0;">

        <h1 style="color:#d5b8ff;
        font-size:34px; letter-spacing:9px;
        margin:0;">
            {code}
        </h1>

    </div>

    <p style="color:#c5bdd5; font-size:13px;">
        This code expires in
        <strong style="color:#ffffff;">
            {OTP_EXPIRY} minutes
        </strong>.
    </p>

    <p style="color:#aaa0bd; font-size:12px;
    margin-top:30px;">
        If you didn't request this code,
        you can safely ignore this email.
    </p>

    <div style="height:1px;
    background:#44345f; margin:25px 0;">
    </div>

    <p style="color:#c4a5ff;
    font-size:15px; font-weight:bold;">
        MUSICA
    </p>

    <p style="color:#8f849f; font-size:11px;">
        Made for music lovers.
    </p>

</div>
</body>
</html>
""", subtype="html")

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(message)

# --------------------------------------------------
# LOGIN LOCATION & SECURITY MONITORING
# --------------------------------------------------

def get_client_ip(request: Request):
    """Return the direct client IP. Forwarded headers are not trusted."""
    if not request.client:
        return None

    ip = request.client.host

    try:
        return str(ipaddress.ip_address(ip))
    except ValueError:
        return None


def get_ip_location(ip_address):
    """Look up approximate IP geolocation; fail safely if unavailable."""

    empty_location = {
        "country": None,
        "country_code": None,
        "city": None,
    }

    if not ip_address:
        return empty_location

    try:
        parsed_ip = ipaddress.ip_address(ip_address)

        # Local/private IP addresses cannot be geolocated.
        if not parsed_ip.is_global:
            return empty_location

        url = (
            f"https://ipwho.is/{urllib.parse.quote(ip_address)}"
            "?fields=success,country,country_code,city"
        )

        req = urllib.request.Request(
            url,
            headers={"User-Agent": "MUSICA-IAM/1.0"},
        )

        with urllib.request.urlopen(req, timeout=5) as response:
            result = json.loads(response.read().decode("utf-8"))

        if not result.get("success"):
            return empty_location

        return {
            "country": result.get("country"),
            "country_code": result.get("country_code"),
            "city": result.get("city"),
        }

    except Exception as error:
        print("IP LOCATION LOOKUP ERROR:", error)
        return empty_location


def send_security_alert_email(email, alert_message, location, ip_address):
    """Send an alert email. Email failures must not interrupt login."""

    if not SMTP_EMAIL or not SMTP_PASSWORD:
        print("SECURITY ALERT EMAIL SKIPPED: SMTP is not configured.")
        return

    country = location.get("country") or "Unknown"
    city = location.get("city") or "Unknown"

    message = EmailMessage()
    message["Subject"] = "MUSICA Security Alert: Suspicious Login"
    message["From"] = SMTP_EMAIL
    message["To"] = email

    message.set_content(f"""Hello,

MUSICA detected unusual login activity on your account.

Activity:
{alert_message}

Location: {city}, {country}
IP address: {ip_address or 'Unavailable'}

If you do not recognize this activity, review your account security
and change your password if necessary.

MUSICA Security Team
""")

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.starttls()
            server.login(SMTP_EMAIL, SMTP_PASSWORD)
            server.send_message(message)

    except Exception as error:
        print("SECURITY ALERT EMAIL ERROR:", error)


def record_login_and_check_security(
    user_id,
    email,
    request: Request,
    auth_method="email",
):
    """Record a successful login and flag rapid country changes."""

    ip_address = get_client_ip(request)
    location = get_ip_location(ip_address)

    country = location.get("country")
    country_code = location.get("country_code")
    city = location.get("city")
    user_agent = request.headers.get("user-agent", "")[:500]

    connection = get_connection()

    alert_message = None
    login_history_id = None

    try:
        # Get the previous successful login.
        previous_login = connection.execute("""
            SELECT id, country, country_code, login_at
            FROM login_history
            WHERE user_id = ?
            ORDER BY login_at DESC, id DESC
            LIMIT 1
        """, (user_id,)).fetchone()

        # Save the current successful login.
        cursor = connection.execute("""
            INSERT INTO login_history (
                user_id,
                ip_address,
                country,
                country_code,
                city,
                user_agent,
                auth_method
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            ip_address,
            country,
            country_code,
            city,
            user_agent,
            auth_method,
        ))

        login_history_id = cursor.lastrowid

        # Check whether the country changed within one hour.
        if (
            previous_login
            and previous_login["country_code"]
            and country_code
            and previous_login["country_code"].upper()
                != country_code.upper()
        ):

            previous_time = datetime.fromisoformat(
                str(previous_login["login_at"])
            ).replace(tzinfo=timezone.utc)

            current_time = datetime.now(timezone.utc)

            time_difference = (
                current_time - previous_time
            ).total_seconds()

            if 0 <= time_difference <= 3600:

                previous_country = (
                    previous_login["country"] or "Unknown"
                )

                alert_message = (
                    f"A login was detected from {country}, but the "
                    f"previous login was from {previous_country}. "
                    f"The time difference was approximately "
                    f"{int(time_difference)} seconds."
                )

                connection.execute("""
                    INSERT INTO security_alerts (
                        user_id,
                        login_history_id,
                        alert_type,
                        severity,
                        message
                    )
                    VALUES (?, ?, ?, ?, ?)
                """, (
                    user_id,
                    login_history_id,
                    "rapid_country_change",
                    "high",
                    alert_message,
                ))

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

    # Send the email after saving the alert.
    if alert_message:
        try:
            send_security_alert_email(
                email,
                alert_message,
                location,
                ip_address,
            )
        except Exception as error:
            print(f"Security alert email failed: {error}")

    return {
        "login_history_id": login_history_id,
        "suspicious_activity": alert_message is not None,
    }


# --------------------------------------------------
# SESSION CREATION
# --------------------------------------------------

def create_login_session(user_id, remember_me):

    raw_token = secrets.token_urlsafe(32)

    duration = (
        timedelta(days=30)
        if remember_me
        else timedelta(hours=12)
    )

    expires_at = (
        datetime.now(timezone.utc) + duration
    ).strftime("%Y-%m-%d %H:%M:%S")

    token_hash = hashlib.sha256(
        raw_token.encode()
    ).hexdigest()

    connection = get_connection()

    try:
        connection.execute("""
            INSERT INTO user_sessions (
                user_id,
                id,
                expires_at
            )
            VALUES (?, ?, ?)
        """, (
            user_id,
            token_hash,
            expires_at,
        ))

        connection.commit()

    finally:
        connection.close()

    return raw_token, expires_at


def finish_login(user_id, remember_me, response: Response):

    token, expires_at = create_login_session(
        user_id,
        remember_me,
    )

    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=(
            30 * 24 * 60 * 60
            if remember_me
            else 12 * 60 * 60
        ),
        path="/",
    )

    return {
        "authenticated": True,
        "message": "Login successful",
        "expires_at": expires_at,
    }

# --------------------------------------------------
# OTP CHALLENGE
# --------------------------------------------------

def create_otp_challenge(user_id, email, purpose):

    challenge_id = secrets.token_urlsafe(24)
    code = f"{secrets.randbelow(1000000):06d}"

    expires = (
        datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY)
    ).strftime("%Y-%m-%d %H:%M:%S")

    connection = get_connection()

    try:
        connection.execute("""
            DELETE FROM email_otp
            WHERE user_id = ? AND purpose = ?
        """, (user_id, purpose))

        connection.execute("""
            INSERT INTO email_otp (
                id, user_id, otp_hash, purpose, expires_at
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            challenge_id,
            user_id,
            hash_otp(challenge_id, code),
            purpose,
            expires
        ))

        connection.commit()

    finally:
        connection.close()

    try:
        send_otp_email(email, code, purpose)

    except Exception:

        connection = get_connection()

        try:
            connection.execute(
                "DELETE FROM email_otp WHERE id = ?",
                (challenge_id,)
            )

            connection.commit()

        finally:
            connection.close()

        raise HTTPException(
            503,
            "Could not send verification email. Please try again."
        )

    return challenge_id


def otp_response(challenge_id, purpose, message):

    return {
        "mfa_required": True,
        "challenge_id": challenge_id,
        "purpose": purpose,
        "expires_in": OTP_EXPIRY * 60,
        "resend_after": RESEND_COOLDOWN,
        "message": message
    }


# --------------------------------------------------
# REGISTER
# --------------------------------------------------

@router.post("/register")
def register(data: RegisterRequest):

    verify_turnstile(data.captcha_token)

    name = data.name.strip()
    email = str(data.email).strip().lower()
    password = data.password

    if not name or len(name) > 100:
        raise HTTPException(400, "Enter a valid name.")

    if len(password) < 8 or len(password) > 128:
        raise HTTPException(
            400,
            "Password must contain 8 to 128 characters."
        )

    connection = get_connection()

    try:
        existing = connection.execute("""
            SELECT id FROM users
            WHERE lower(email) = lower(?)
        """, (email,)).fetchone()

        if existing:
            raise HTTPException(
                409,
                "An account with this email already exists."
            )

        cursor = connection.execute("""
            INSERT INTO users (
                name,
                email,
                password_hash,
                email_verified,
                role,
                status
            )
            VALUES (?, ?, ?, 0, 'user', 'active')
        """, (
            name,
            email,
            hash_password(password)
        ))

        user_id = cursor.lastrowid
        connection.commit()

    finally:
        connection.close()

    challenge_id = create_otp_challenge(
        user_id,
        email,
        "signup"
    )

    return otp_response(
        challenge_id,
        "signup",
        "Verification code sent to your email."
    )


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@router.post("/login")
def login(data: LoginRequest):

    verify_turnstile(data.captcha_token)

    email = str(data.email).strip().lower()

    connection = get_connection()

    try:
        user = connection.execute("""
            SELECT
                id,
                name,
                email,
                role,
                status,
                password_hash,
                email_verified
            FROM users
            WHERE lower(email) = lower(?)
        """, (email,)).fetchone()

    finally:
        connection.close()

    if (
        not user
        or not user["password_hash"]
        or not verify_password(
            data.password,
            user["password_hash"]
        )
    ):
        raise HTTPException(
            401,
            "Invalid email or password."
        )

    if user["status"] != "active":
        raise HTTPException(
            403,
            "Account is inactive."
        )

    if not user["email_verified"]:

        challenge_id = create_otp_challenge(
            user["id"],
            user["email"],
            "signup"
        )

        return otp_response(
            challenge_id,
            "signup",
            "Verify your email to activate your account."
        )

    challenge_id = create_otp_challenge(
        user["id"],
        user["email"],
        "login"
    )

    return otp_response(
        challenge_id,
        "login",
        "Login verification code sent to your email."
    )

# --------------------------------------------------
# VERIFY OTP
# --------------------------------------------------

@router.post("/mfa/verify")
def verify_mfa(
    data: VerifyRequest,
    response: Response,
    request: Request,
):

    if not re.fullmatch(r"\d{6}", data.code):
        raise HTTPException(400, "Enter a valid 6-digit code.")

    connection = get_connection()

    try:
        challenge = connection.execute("""
            SELECT * FROM email_otp
            WHERE id = ?
        """, (data.challenge_id,)).fetchone()

        if not challenge or challenge["verified_at"]:
            raise HTTPException(400, "Invalid or expired challenge.")

        if challenge["attempts"] >= MAX_ATTEMPTS:
            raise HTTPException(
                429,
                "Too many attempts. Request a new code."
            )

        expires = datetime.strptime(
            challenge["expires_at"],
            "%Y-%m-%d %H:%M:%S"
        ).replace(tzinfo=timezone.utc)

        if datetime.now(timezone.utc) >= expires:
            raise HTTPException(
                400,
                "Code expired. Request a new one."
            )

        expected_hash = hash_otp(
            data.challenge_id,
            data.code
        )

        if not hmac.compare_digest(
            expected_hash,
            challenge["otp_hash"]
        ):
            connection.execute("""
                UPDATE email_otp
                SET attempts = attempts + 1
                WHERE id = ?
            """, (data.challenge_id,))

            connection.commit()

            raise HTTPException(
                400,
                "Incorrect verification code."
            )

        user = connection.execute("""
            SELECT id, name, email, role, status
            FROM users
            WHERE id = ?
        """, (challenge["user_id"],)).fetchone()

        if not user or user["status"] != "active":
            raise HTTPException(403, "Account is inactive.")

        purpose = challenge["purpose"]

        if purpose == "signup":
            connection.execute("""
                UPDATE users
                SET email_verified = 1
                WHERE id = ?
            """, (user["id"],))

        connection.execute("""
            UPDATE email_otp
            SET verified_at = datetime('now')
            WHERE id = ?
        """, (data.challenge_id,))

        connection.commit()

    finally:
        connection.close()

    if purpose == "signup":
        return {
            "authenticated": False,
            "email_verified": True,
            "message": "Email verified successfully. You can now sign in."
        }

    if purpose == "login":
        finish_login(user["id"], data.remember_me, response)

        try:
            record_login_and_check_security(
                user_id=user["id"],
                email=user["email"],
                request=request,
                auth_method="email",
            )
        except Exception as error:
            print("LOGIN MONITORING ERROR:", error)

        return {
            "authenticated": True,
            "user": dict(user),
            "message": "MUSICA login successful."
        }

    raise HTTPException(400, "Unsupported verification purpose.")


# --------------------------------------------------
# RESEND OTP
# --------------------------------------------------

@router.post("/mfa/resend")
def resend_otp(data: ResendRequest):

    connection = get_connection()

    try:
        challenge = connection.execute("""
            SELECT * FROM email_otp
            WHERE id = ?
        """, (data.challenge_id,)).fetchone()

        if not challenge or challenge["verified_at"]:
            raise HTTPException(
                400,
                "Invalid verification request."
            )

        if challenge["attempts"] >= MAX_ATTEMPTS:
            raise HTTPException(
                429,
                "Too many attempts. Start a new verification session."
            )

        created = datetime.strptime(
            challenge["created_at"],
            "%Y-%m-%d %H:%M:%S"
        ).replace(tzinfo=timezone.utc)

        elapsed = (
            datetime.now(timezone.utc) - created
        ).total_seconds()

        if elapsed < RESEND_COOLDOWN:
            raise HTTPException(
                429,
                f"Please wait {int(RESEND_COOLDOWN - elapsed)} seconds."
            )

        user = connection.execute("""
            SELECT email FROM users
            WHERE id = ?
        """, (challenge["user_id"],)).fetchone()

        if not user:
            raise HTTPException(404, "Account not found.")

        user_id = challenge["user_id"]
        email = user["email"]
        purpose = challenge["purpose"]

    finally:
        connection.close()

    new_challenge = create_otp_challenge(
        user_id,
        email,
        purpose
    )

    return otp_response(
        new_challenge,
        purpose,
        "A new verification code has been sent."
    )


# --------------------------------------------------
# CHANGE EMAIL DURING SIGNUP VERIFICATION
# --------------------------------------------------

@router.post("/mfa/change-email")
def change_email(data: ChangeEmailRequest):

    new_email = str(data.email).strip().lower()

    connection = get_connection()

    try:
        challenge = connection.execute("""
            SELECT * FROM email_otp
            WHERE id = ?
        """, (data.challenge_id,)).fetchone()

        if not challenge or challenge["verified_at"]:
            raise HTTPException(
                400,
                "This verification session is no longer valid."
            )

        if challenge["purpose"] != "signup":
            raise HTTPException(
                400,
                "Email can only be changed during signup verification."
            )

        user = connection.execute("""
            SELECT id, email_verified
            FROM users
            WHERE id = ?
        """, (challenge["user_id"],)).fetchone()

        if not user or user["email_verified"]:
            raise HTTPException(
                400,
                "This account's email cannot be changed here."
            )

        existing = connection.execute("""
            SELECT id FROM users
            WHERE lower(email) = lower(?) AND id != ?
        """, (new_email, user["id"])).fetchone()

        if existing:
            raise HTTPException(
                409,
                "This email is already associated with another account."
            )

        connection.execute("""
            UPDATE users
            SET email = ?
            WHERE id = ?
        """, (new_email, user["id"]))

        connection.commit()
        user_id = user["id"]

    finally:
        connection.close()

    new_challenge = create_otp_challenge(
        user_id,
        new_email,
        "signup"
    )

    return otp_response(
        new_challenge,
        "signup",
        "Your email was updated. A new verification code has been sent."
    )


# --------------------------------------------------
# FORGOT PASSWORD
# --------------------------------------------------

@router.post("/forgot-password")
def forgot_password(data: ForgotPasswordRequest):

    verify_turnstile(data.captcha_token)

    email = str(data.email).strip().lower()

    connection = get_connection()

    try:
        user = connection.execute("""
            SELECT id, email, password_hash, status
            FROM users
            WHERE lower(email) = lower(?)
        """, (email,)).fetchone()

    finally:
        connection.close()

    challenge_id = secrets.token_urlsafe(24)

    if (
        user
        and user["password_hash"]
        and user["status"] == "active"
    ):
        challenge_id = create_otp_challenge(
            user["id"],
            user["email"],
            "reset"
        )

    return otp_response(
        challenge_id,
        "reset",
        "If an eligible account exists for this email, a password reset code has been sent."
    )


# --------------------------------------------------
# RESET PASSWORD
# --------------------------------------------------

@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest):

    if not re.fullmatch(r"\d{6}", data.code):
        raise HTTPException(
            400,
            "Enter a valid 6-digit code."
        )

    if len(data.new_password) < 8 or len(data.new_password) > 128:
        raise HTTPException(
            400,
            "Password must contain 8 to 128 characters."
        )

    connection = get_connection()

    try:
        challenge = connection.execute("""
            SELECT *
            FROM email_otp
            WHERE id = ? AND purpose = 'reset'
        """, (data.challenge_id,)).fetchone()

        if not challenge or challenge["verified_at"]:
            raise HTTPException(
                400,
                "Invalid or expired password reset request."
            )

        if challenge["attempts"] >= MAX_ATTEMPTS:
            raise HTTPException(
                429,
                "Too many attempts. Request a new code."
            )

        expires = datetime.strptime(
            challenge["expires_at"],
            "%Y-%m-%d %H:%M:%S"
        ).replace(tzinfo=timezone.utc)

        if datetime.now(timezone.utc) >= expires:
            raise HTTPException(
                400,
                "Code expired. Request a new one."
            )

        expected_hash = hash_otp(
            data.challenge_id,
            data.code
        )

        if not hmac.compare_digest(
            expected_hash,
            challenge["otp_hash"]
        ):
            connection.execute("""
                UPDATE email_otp
                SET attempts = attempts + 1
                WHERE id = ?
            """, (data.challenge_id,))

            connection.commit()

            raise HTTPException(
                400,
                "Incorrect verification code."
            )

        user = connection.execute("""
            SELECT id, status
            FROM users
            WHERE id = ?
        """, (challenge["user_id"],)).fetchone()

        if not user or user["status"] != "active":
            raise HTTPException(
                403,
                "Account is inactive."
            )

        new_hash = hash_password(data.new_password)

        connection.execute("""
            UPDATE users
            SET password_hash = ?
            WHERE id = ?
        """, (new_hash, user["id"]))

        connection.execute("""
            UPDATE email_otp
            SET verified_at = datetime('now')
            WHERE id = ?
        """, (data.challenge_id,))

        connection.execute("""
            DELETE FROM user_sessions
            WHERE user_id = ?
        """, (user["id"],))

        connection.execute("""
            DELETE FROM email_otp
            WHERE user_id = ?
              AND purpose = 'reset'
              AND id != ?
        """, (user["id"], data.challenge_id))

        connection.commit()

    finally:
        connection.close()

    return {
        "success": True,
        "message": "Your password has been reset successfully. Please sign in with your new password."
    }

