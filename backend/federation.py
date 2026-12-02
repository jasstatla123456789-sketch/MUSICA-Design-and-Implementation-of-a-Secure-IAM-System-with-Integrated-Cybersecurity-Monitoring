
import os
import hashlib
import secrets
from pathlib import Path
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

from dotenv import load_dotenv
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, Field
from fastapi.responses import RedirectResponse
from authlib.integrations.starlette_client import OAuth

from database import get_connection

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "http://localhost:8000/api/auth/oauth/google/callback"
)

FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173"
)

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
    raise RuntimeError(
        "Google OAuth credentials are missing from backend/.env"
    )

router = APIRouter(prefix="/api/auth", tags=["Federation"])

# --------------------------------------------------
# USER PROFILE AND SETTINGS MODELS
# --------------------------------------------------

class ProfileUpdate(BaseModel):
    display_name: str = Field(min_length=1, max_length=100)
    bio: str = Field(default="", max_length=500)

class SettingsUpdate(BaseModel):
    theme: str = "dark"
    accent_color: str = "#8B5CF6"

    autoplay: bool = True
    audio_quality: str = "high"

    notifications: bool = True
    new_releases: bool = True
    recommendations: bool = True

    private_profile: bool = False

# --------------------------------------------------
# GOOGLE OIDC CLIENT
# --------------------------------------------------

oauth = OAuth()

oauth.register(
    name="google",
    client_id=GOOGLE_CLIENT_ID,
    client_secret=GOOGLE_CLIENT_SECRET,
    server_metadata_url=(
        "https://accounts.google.com/.well-known/openid-configuration"
    ),
    client_kwargs={
        "scope": "openid email profile"
    }
)

# --------------------------------------------------
# SESSION HELPERS
# --------------------------------------------------

SESSION_COOKIE = "musica_session"
SESSION_DURATION = timedelta(days=7)


def hash_session(session_token):
    return hashlib.sha256(
        session_token.encode("utf-8")
    ).hexdigest()


def create_session(user_id):
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_session(raw_token)

    expires_at = (
        datetime.now(timezone.utc) + SESSION_DURATION
    ).strftime("%Y-%m-%d %H:%M:%S")

    connection = get_connection()

    try:
        connection.execute(
            """
            INSERT INTO user_sessions (id, user_id, expires_at)
            VALUES (?, ?, ?)
            """,
            (token_hash, user_id, expires_at)
        )
        connection.commit()
    finally:
        connection.close()

    return raw_token


def set_session_cookie(response, token):
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=int(SESSION_DURATION.total_seconds()),
        path="/"
    )


def get_authenticated_user(request):
    token = request.cookies.get(SESSION_COOKIE)

    if not token:
        raise HTTPException(401, "Authentication required")

    token_hash = hash_session(token)

    connection = get_connection()

    try:
        user = connection.execute(
            """
            SELECT users.id, users.name, users.email,
                   users.role, users.status
            FROM user_sessions
            JOIN users ON users.id = user_sessions.user_id
            WHERE user_sessions.id = ?
              AND user_sessions.revoked_at IS NULL
              AND user_sessions.expires_at > datetime('now')
            """,
            (token_hash,)
        ).fetchone()
    finally:
        connection.close()

    if not user or user["status"] != "active":
        raise HTTPException(401, "Session expired or invalid")

    return dict(user)


# --------------------------------------------------
# GOOGLE FEDERATION LOGIN
# --------------------------------------------------

@router.get("/oauth/google")
async def google_login(request: Request):

    return await oauth.google.authorize_redirect(
        request,
        GOOGLE_REDIRECT_URI
    )


# --------------------------------------------------
# GOOGLE FEDERATION CALLBACK
# --------------------------------------------------

@router.get("/oauth/google/callback")
async def google_callback(request: Request):

    try:
        token = await oauth.google.authorize_access_token(request)

        # Authlib validates the OIDC ID token and exposes claims.
        user_info = token.get("userinfo")

        if not user_info:
            raise ValueError("Google identity information unavailable")

        google_id = user_info.get("sub")
        email = user_info.get("email")
        name = user_info.get("name") or "MUSICA User"
        email_verified = user_info.get("email_verified")

        if not google_id or not email:
            raise ValueError("Required Google identity claims are missing")

        if email_verified is not True:
            raise ValueError("Google email is not verified")

        connection = get_connection()

        try:
            # Find an existing Google identity.
            identity = connection.execute(
                """
                SELECT user_id
                FROM federated_identities
                WHERE provider = 'google'
                  AND provider_user_id = ?
                """,
                (google_id,)
            ).fetchone()

            if identity:
                user_id = identity["user_id"]

                user = connection.execute(
                    "SELECT * FROM users WHERE id = ?",
                    (user_id,)
                ).fetchone()

                if not user or user["status"] != "active":
                    raise ValueError("This MUSICA account is inactive.")

            else:
                # Do not automatically link Google to an existing
                # password-based account using email alone.
                existing_user = connection.execute(
                    "SELECT id FROM users WHERE email = ?",
                    (email,)
                ).fetchone()

                if existing_user:
                    raise ValueError("account_exists")

                # Create a new MUSICA account.
                cursor = connection.execute(
                    """
                    INSERT INTO users (name, email, role, status)
                    VALUES (?, ?, 'user', 'active')
                    """,
                    (name, email)
                )

                user_id = cursor.lastrowid

                # Link the Google identity.
                connection.execute(
                    """
                    INSERT INTO federated_identities
                    (user_id, provider, provider_user_id, email)
                    VALUES (?, 'google', ?, ?)
                    """,
                    (user_id, google_id, email)
                )

            # Create MUSICA's own session.
            raw_token = secrets.token_urlsafe(32)

            token_hash = hash_session(raw_token)

            expires_at = (
                datetime.now(timezone.utc) + SESSION_DURATION
            ).strftime("%Y-%m-%d %H:%M:%S")

            connection.execute(
                """
                INSERT INTO user_sessions (id, user_id, expires_at)
                VALUES (?, ?, ?)
                """,
                (token_hash, user_id, expires_at)
            )

            connection.commit()

        finally:
            connection.close()

        response = RedirectResponse(
            url=f"{FRONTEND_URL}/?federated=success",
            status_code=303
        )

        set_session_cookie(response, raw_token)

        return response

    except ValueError as error:
        if str(error) == "account_exists":
            reason = "account_exists"
        else:
            reason = "verification_failed"

        return RedirectResponse(
            url=f"{FRONTEND_URL}/?federated=error&{urlencode({'reason': reason})}",
            status_code=303
        )

    except Exception as error:
         import traceback
         traceback.print_exc()

         return RedirectResponse(
              url=f"{FRONTEND_URL}/?federated=error&reason=login_failed",
              status_code=303
    )


# --------------------------------------------------
# CURRENT AUTHENTICATED USER
# --------------------------------------------------

@router.get("/me")
async def current_user(request: Request):

    user = get_authenticated_user(request)

    return {
        "authenticated": True,
        "user": user
    }


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@router.post("/logout")
async def logout(request: Request):

    token = request.cookies.get(SESSION_COOKIE)

    if token:
        connection = get_connection()

        try:
            connection.execute(
                """
                UPDATE user_sessions
                SET revoked_at = datetime('now')
                WHERE id = ?
                """,
                (hash_session(token),)
            )
            connection.commit()
        finally:
            connection.close()

    response = RedirectResponse(
        url=f"{FRONTEND_URL}/",
        status_code=303
    )

    response.delete_cookie(
        key=SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax"
    )

    return response

# --------------------------------------------------
# USER SECURITY - LOGIN HISTORY AND ALERTS
# --------------------------------------------------

@router.get("/security/login-history")
async def get_login_history(request: Request):

    user = get_authenticated_user(request)
    user_id = user["id"]

    connection = get_connection()

    try:
        history = connection.execute("""
            SELECT
                id,
                ip_address,
                country,
                country_code,
                city,
                user_agent,
                auth_method,
                login_at
            FROM login_history
            WHERE user_id = ?
            ORDER BY login_at DESC
            LIMIT 50
        """, (user_id,)).fetchall()

        return {
            "success": True,
            "login_history": [dict(row) for row in history]
        }

    finally:
        connection.close()


@router.get("/security/alerts")
async def get_security_alerts(request: Request):

    user = get_authenticated_user(request)
    user_id = user["id"]

    connection = get_connection()

    try:
        alerts = connection.execute("""
            SELECT
                id,
                login_history_id,
                alert_type,
                severity,
                message,
                is_read,
                created_at
            FROM security_alerts
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 50
        """, (user_id,)).fetchall()

        return {
            "success": True,
            "alerts": [dict(row) for row in alerts]
        }

    finally:
        connection.close()


@router.patch("/security/alerts/{alert_id}/read")
async def mark_security_alert_read(
    alert_id: int,
    request: Request
):

    user = get_authenticated_user(request)
    user_id = user["id"]

    connection = get_connection()

    try:
        cursor = connection.execute("""
            UPDATE security_alerts
            SET is_read = 1
            WHERE id = ?
              AND user_id = ?
        """, (alert_id, user_id))

        connection.commit()

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Security alert not found"
            )

        return {
            "success": True,
            "message": "Security alert marked as read"
        }

    finally:
        connection.close()

# --------------------------------------------------
# USER PROFILE - UPDATE DISPLAY NAME
# --------------------------------------------------

@router.put("/profile")
async def update_profile(
    data: ProfileUpdate,
    request: Request
):
    user = get_authenticated_user(request)
    user_id = user["id"]

    display_name = data.display_name.strip()

    if not display_name:
        raise HTTPException(
            status_code=400,
            detail="Display name cannot be empty"
        )

    connection = get_connection()

    try:
        connection.execute("""
            UPDATE users
            SET name = ?
            WHERE id = ?
        """, (display_name, user_id))

        connection.commit()

        return {
            "success": True,
            "message": "Display name updated successfully",
            "display_name": display_name
        }

    finally:
        connection.close()


# --------------------------------------------------
# USER SETTINGS - GET SAVED SETTINGS
# --------------------------------------------------

@router.get("/settings")
async def get_user_settings(request: Request):

    user = get_authenticated_user(request)
    user_id = user["id"]

    connection = get_connection()

    try:
        settings = connection.execute("""
            SELECT
                theme,
                accent_color,
                autoplay,
                audio_quality,
                notifications,
                new_releases,
                recommendations,
                private_profile
            FROM user_settings
            WHERE user_id = ?
        """, (user_id,)).fetchone()

        if not settings:
            connection.execute("""
                INSERT OR IGNORE INTO user_settings (user_id)
                VALUES (?)
            """, (user_id,))

            connection.commit()

            settings = connection.execute("""
                SELECT
                    theme,
                    accent_color,
                    autoplay,
                    audio_quality,
                    notifications,
                    new_releases,
                    recommendations,
                    private_profile
                FROM user_settings
                WHERE user_id = ?
            """, (user_id,)).fetchone()

        result = dict(settings)

        for key in (
            "autoplay",
            "notifications",
            "new_releases",
            "recommendations",
            "private_profile"
        ):
            result[key] = bool(result[key])

        return {
            "success": True,
            "settings": result
        }

    finally:
        connection.close()


# --------------------------------------------------
# USER SETTINGS - SAVE SETTINGS
# --------------------------------------------------

@router.put("/settings")
async def save_user_settings(
    data: SettingsUpdate,
    request: Request
):

    user = get_authenticated_user(request)
    user_id = user["id"]

    if data.theme not in ("dark", "light"):
        raise HTTPException(400, "Invalid theme")

    if data.audio_quality not in ("low", "medium", "high"):
        raise HTTPException(400, "Invalid audio quality")

    if (
        len(data.accent_color) != 7
        or not data.accent_color.startswith("#")
        or any(c not in "0123456789abcdefABCDEF"
               for c in data.accent_color[1:])
    ):
        raise HTTPException(400, "Invalid accent colour")

    connection = get_connection()

    try:
        connection.execute("""
            INSERT INTO user_settings (
                user_id,
                theme,
                accent_color,
                autoplay,
                audio_quality,
                notifications,
                new_releases,
                recommendations,
                private_profile,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)

            ON CONFLICT(user_id) DO UPDATE SET
                theme = excluded.theme,
                accent_color = excluded.accent_color,
                autoplay = excluded.autoplay,
                audio_quality = excluded.audio_quality,
                notifications = excluded.notifications,
                new_releases = excluded.new_releases,
                recommendations = excluded.recommendations,
                private_profile = excluded.private_profile,
                updated_at = CURRENT_TIMESTAMP
        """, (
            user_id,
            data.theme,
            data.accent_color,
            int(data.autoplay),
            data.audio_quality,
            int(data.notifications),
            int(data.new_releases),
            int(data.recommendations),
            int(data.private_profile)
        ))

        connection.commit()

        return {
            "success": True,
            "message": "Settings saved successfully"
        }

    finally:
        connection.close()
@router.get("/profile")
def get_profile(request: Request):
    user = get_authenticated_user(request)
    user_id = user["id"]

    connection = get_connection()

    try:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_profiles (
                user_id INTEGER PRIMARY KEY,
                bio TEXT DEFAULT '',
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        profile = connection.execute("""
            SELECT bio
            FROM user_profiles
            WHERE user_id = ?
        """, (user_id,)).fetchone()

        connection.commit()

        return {
            "name": user["name"],
            "email": user["email"],
            "bio": profile["bio"] if profile else ""
        }

    finally:
        connection.close()


@router.put("/profile")
def update_profile(data: ProfileUpdate, request: Request):
    user = get_authenticated_user(request)
    user_id = user["id"]

    display_name = data.display_name.strip()
    bio = data.bio.strip()

    if not display_name:
        raise HTTPException(
            status_code=400,
            detail="Name cannot be empty."
        )

    connection = get_connection()

    try:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_profiles (
                user_id INTEGER PRIMARY KEY,
                bio TEXT DEFAULT '',
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        connection.execute("""
            UPDATE users
            SET name = ?
            WHERE id = ?
        """, (display_name, user_id))

        connection.execute("""
            INSERT INTO user_profiles (user_id, bio)
            VALUES (?, ?)
            ON CONFLICT(user_id)
            DO UPDATE SET bio = excluded.bio
        """, (user_id, bio))

        connection.commit()

        return {
            "success": True,
            "message": "Profile updated successfully."
        }

    except Exception:
        connection.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update profile."
        )

    finally:
        connection.close()