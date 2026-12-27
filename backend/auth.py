import os
import secrets
from pathlib import Path

from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Depends
from pwdlib import PasswordHash
from pydantic import BaseModel, Field
from sqlalchemy import select

from captcha import human
from limit import login_limit
from database import SessionLocal
from models import Company, User

# Secret used to sign cookies: from the host's settings, or a local file
SECRET_KEY = os.getenv("SESSION_SECRET", "")
if not SECRET_KEY:
    KEY_FILE = Path(__file__).parent / "secret.key"
    if not KEY_FILE.exists():
        KEY_FILE.write_text(secrets.token_hex(32))
    SECRET_KEY = KEY_FILE.read_text().strip()

hasher = PasswordHash.recommended()
# Checked for unknown emails, so both failures take similar time
DUMMY_HASH = hasher.hash("not-a-real-password")

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(max_length=128)
    portal: Literal["customer", "business"] = "business"


def user_info(db, user):
    company = db.get(Company, user.company_id)
    return {"email": user.email, "role": user.role, "company": company.name}


def current_user(db, request, portal):
    user_id = request.session.get(f"{portal}_id")
    user = db.get(User, user_id) if user_id else None
    if user is None or user.role != portal:
        raise HTTPException(401, "Please log in")
    return user


@router.post("/login", dependencies=[Depends(login_limit), Depends(human)])
def login(data: LoginRequest, request: Request):
    with SessionLocal() as db:
        email = data.email.strip().lower()
        user = db.scalar(select(User).where(User.email == email))
        stored_hash = user.password_hash if user else DUMMY_HASH
        valid = hasher.verify(data.password, stored_hash)
        if not valid or user is None or user.role != data.portal:
            raise HTTPException(401, "Wrong email or password")
        request.session[f"{data.portal}_id"] = user.id
        return user_info(db, user)


@router.get("/me")
def me(request: Request, portal: Literal["customer", "business"] = "business"):
    with SessionLocal() as db:
        return user_info(db, current_user(db, request, portal))


@router.post("/logout")
def logout(request: Request, portal: Literal["customer", "business"] = "business"):
    request.session.pop(f"{portal}_id", None)
    return {"message": "Logged out"}
