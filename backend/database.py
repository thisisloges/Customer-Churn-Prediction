import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = Path(__file__).parent / "churn.db"

# The host gives DATABASE_URL (Postgres). Without it, the local SQLite file is used.
URL = os.getenv("DATABASE_URL", "").strip()

if URL:
    for prefix in ("postgresql://", "postgres://"):
        if URL.startswith(prefix):
            URL = "postgresql+psycopg://" + URL[len(prefix):]
    # pre_ping: replace connections that dropped while the database was asleep
    engine = create_engine(URL, pool_pre_ping=True, pool_recycle=300)
else:
    engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, record):
        # SQLite ignores links between tables unless this is on
        connection.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass