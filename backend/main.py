
from pathlib import Path
import shutil
import uuid
from fastapi.staticfiles import StaticFiles
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from database import get_connection
import os
from dotenv import load_dotenv
from starlette.middleware.sessions import SessionMiddleware

from federation import router as federation_router
from auth import router as email_auth_router
load_dotenv()

app = FastAPI(title="MUSICA Backend")
SESSION_SECRET = os.getenv("SESSION_SECRET")

if not SESSION_SECRET:
    raise RuntimeError("SESSION_SECRET is missing from .env")

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    same_site="lax",
    https_only=False
)

app.include_router(federation_router)
app.include_router(email_auth_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

BASE_DIR = Path(__file__).resolve().parent
SONG_DIR = BASE_DIR / "uploads" / "songs"
app.mount(
    "/uploads",
    StaticFiles(directory=BASE_DIR / "uploads"),
    name="uploads"
)
COVER_DIR = BASE_DIR / "uploads" / "covers"

SONG_DIR.mkdir(parents=True, exist_ok=True)
COVER_DIR.mkdir(parents=True, exist_ok=True)

@app.get("/")
def home():
    return {"message": "MUSICA Backend is running!"}

@app.get("/api/health")
def health():
    return {"status": "healthy"}

@app.post("/api/songs/upload")
async def upload_song(
    title: str = Form(...),
    artist: str = Form(...),
    album: str = Form(""),
    genre: str = Form(""),
    release_date: str = Form(""),
    description: str = Form(""),
    audio: UploadFile = File(...),
    cover: UploadFile = File(...)
):
    if audio.content_type not in ["audio/mpeg", "audio/wav", "audio/x-wav"]:
        raise HTTPException(400, "Upload an MP3 or WAV audio file.")

    if cover.content_type not in ["image/jpeg", "image/png", "image/webp"]:
        raise HTTPException(400, "Upload a JPG, PNG or WEBP cover image.")

    song_id = uuid.uuid4().hex

    audio_ext = Path(audio.filename or "").suffix.lower()
    cover_ext = Path(cover.filename or "").suffix.lower()

    if audio_ext not in [".mp3", ".wav"]:
        raise HTTPException(400, "Invalid audio extension.")

    if cover_ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(400, "Invalid cover extension.")

    audio_name = f"{song_id}{audio_ext}"
    cover_name = f"{song_id}{cover_ext}"

    audio_path = SONG_DIR / audio_name
    cover_path = COVER_DIR / cover_name

    try:
        with audio_path.open("wb") as destination:
            shutil.copyfileobj(audio.file, destination)

        with cover_path.open("wb") as destination:
            shutil.copyfileobj(cover.file, destination)

        connection = get_connection()
        connection.execute(
            """
            INSERT INTO songs
            (title, artist, album, genre, release_date,
             description, audio_file, cover_file, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
            """,
            (
                title, artist, album, genre, release_date,
                description, audio_name, cover_name
            )
        )
        connection.commit()
        connection.close()

    except Exception:
        audio_path.unlink(missing_ok=True)
        cover_path.unlink(missing_ok=True)
        raise HTTPException(500, "Song upload failed.")

    return {
        "message": "Song uploaded successfully!",
        "song_id": song_id,
        "status": "pending"
    }
@app.get("/api/songs")
def get_songs():
    connection = get_connection()

    songs = connection.execute(
        "SELECT * FROM songs WHERE status = 'approved' ORDER BY uploaded_at DESC"
    ).fetchall()

    connection.close()

    return [dict(song) for song in songs]
@app.put("/api/songs/{song_id}/approve")
def approve_song(song_id: int):
    connection = get_connection()

    cursor = connection.execute(
        "UPDATE songs SET status = 'approved' WHERE id = ?",
        (song_id,)
    )

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Song not found")

    return {"message": "Song approved successfully"}
@app.get("/api/songs/pending")
def get_pending_songs():
    connection = get_connection()

    songs = connection.execute(
        "SELECT * FROM songs WHERE status = 'pending' ORDER BY uploaded_at DESC"
    ).fetchall()

    connection.close()

    return [dict(song) for song in songs]