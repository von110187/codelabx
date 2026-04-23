from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

# SQLite requires check_same_thread=False because FastAPI handles each request
# on a different thread. This flag is ignored by other dialects (PostgreSQL,
# MySQL), so it is safe to leave in for all environments.
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db() -> None:
    """Create all tables on startup. Safe to call multiple times — SQLAlchemy
    skips tables that already exist."""
    from app.models import user, review  # noqa: F401 — registers models with Base
    Base.metadata.create_all(bind=engine)


def get_db():
    """FastAPI dependency that yields a database session and guarantees
    the connection is closed when the request finishes, even on error."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
