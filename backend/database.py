
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "musica.db"


def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize_database():
    connection = get_connection()

    try:
        # --------------------------------------------------
        # MUSIC DATABASE
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS songs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                artist TEXT NOT NULL,
                album TEXT,
                genre TEXT,
                release_date TEXT,
                description TEXT,
                audio_file TEXT NOT NULL,
                cover_file TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # --------------------------------------------------
        # USER ACCOUNTS
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                role TEXT NOT NULL DEFAULT 'user',
                status TEXT NOT NULL DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(users)"
            ).fetchall()
        }

        if "password_hash" not in columns:
            connection.execute(
                "ALTER TABLE users ADD COLUMN password_hash TEXT"
            )

        if "email_verified" not in columns:
            connection.execute("""
                ALTER TABLE users
                ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0
            """)

        # --------------------------------------------------
        # FEDERATED IDENTITIES
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS federated_identities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                provider TEXT NOT NULL,
                provider_user_id TEXT NOT NULL,
                email TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id),
                UNIQUE(provider, provider_user_id)
            )
        """)

        # --------------------------------------------------
        # LOGIN SESSIONS
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_sessions (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP NOT NULL,
                revoked_at TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)

        # --------------------------------------------------
        # EMAIL OTP CHALLENGES
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS email_otp (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                otp_hash TEXT NOT NULL,
                purpose TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                verified_at TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_email_otp_user
            ON email_otp(user_id, purpose)
        """)

        # --------------------------------------------------
        # LOGIN HISTORY
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS login_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                ip_address TEXT,
                country TEXT,
                country_code TEXT,
                city TEXT,
                user_agent TEXT,
                auth_method TEXT NOT NULL DEFAULT 'email',
                login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_login_history_user
            ON login_history(user_id, login_at)
        """)

        # --------------------------------------------------
        # SECURITY ALERTS
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS security_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                login_history_id INTEGER,
                alert_type TEXT NOT NULL,
                severity TEXT NOT NULL DEFAULT 'medium'
                    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
                message TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (login_history_id)
                    REFERENCES login_history(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_security_alerts_user
            ON security_alerts(user_id, created_at)
        """)

        # --------------------------------------------------
        # USER SETTINGS
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_settings (
                user_id INTEGER PRIMARY KEY,

                theme TEXT NOT NULL DEFAULT 'dark',
                accent_color TEXT NOT NULL DEFAULT '#8B5CF6',

                autoplay INTEGER NOT NULL DEFAULT 1,
                audio_quality TEXT NOT NULL DEFAULT 'high',

                notifications INTEGER NOT NULL DEFAULT 1,
                new_releases INTEGER NOT NULL DEFAULT 1,
                recommendations INTEGER NOT NULL DEFAULT 1,

                private_profile INTEGER NOT NULL DEFAULT 0,

                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        # Create settings automatically for new users
        connection.execute("""
            CREATE TRIGGER IF NOT EXISTS create_user_settings
            AFTER INSERT ON users
            BEGIN
                INSERT OR IGNORE INTO user_settings (user_id)
                VALUES (NEW.id);
            END
        """)

        # Create settings for existing users
        connection.execute("""
            INSERT OR IGNORE INTO user_settings (user_id)
            SELECT id FROM users
        """)

        # --------------------------------------------------
        # ZEMS WALLET
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS zems_wallets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                balance INTEGER NOT NULL DEFAULT 0
                    CHECK (balance >= 0),
                membership_plan TEXT NOT NULL DEFAULT 'free'
                    CHECK (membership_plan IN ('free', 'standard', 'premium')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        # --------------------------------------------------
        # ZEMS TRANSACTION HISTORY
        # --------------------------------------------------

        connection.execute("""
            CREATE TABLE IF NOT EXISTS zems_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                transaction_type TEXT NOT NULL
                    CHECK (transaction_type IN ('credit', 'debit')),
                amount INTEGER NOT NULL CHECK (amount > 0),
                description TEXT NOT NULL,
                balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_zems_transactions_user
            ON zems_transactions(user_id, created_at)
        """)

        # --------------------------------------------------
        # AUTOMATIC WALLET CREATION
        # --------------------------------------------------

        connection.execute("""
            CREATE TRIGGER IF NOT EXISTS create_user_zems_wallet
            AFTER INSERT ON users
            BEGIN
                INSERT OR IGNORE INTO zems_wallets (user_id)
                VALUES (NEW.id);
            END
        """)

        connection.execute("""
            INSERT OR IGNORE INTO zems_wallets (user_id)
            SELECT id FROM users
        """)

        connection.commit()

    finally:
        connection.close()


initialize_database()
