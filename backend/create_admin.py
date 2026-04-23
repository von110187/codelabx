"""
Run this once to create an admin user:
    python create_admin.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from app.db.database import SessionLocal, init_db
from app.models.user import User
from app.services.auth_service import hash_password

init_db()

db = SessionLocal()

email    = input("Admin email: ").strip().lower()
username = input("Admin username: ").strip()
password = input("Admin password: ").strip()

if db.query(User).filter(User.email == email).first():
    print("A user with that email already exists.")
    sys.exit(1)

user = User(
    username=username,
    email=email,
    password=hash_password(password),
    is_admin=True,
)
db.add(user)
db.commit()
print(f"Admin user '{username}' created successfully.")
db.close()
