from sqlalchemy import Boolean, Column, DateTime, Integer, String
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.db.database import Base

_now = lambda: datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id         = Column(Integer, primary_key=True, index=True)
    username   = Column(String(50),  unique=True, index=True, nullable=False)
    email      = Column(String(100), unique=True, index=True, nullable=False)
    # Stores the bcrypt hash, never the plaintext password.
    password   = Column(String(255), nullable=False)
    is_admin   = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=_now)

    # cascade="all, delete" ensures reviews and suggestions are removed
    # automatically when a user account is deleted.
    reviews     = relationship("Review",     back_populates="user", cascade="all, delete")
    suggestions = relationship("Suggestion", back_populates="user", cascade="all, delete")
