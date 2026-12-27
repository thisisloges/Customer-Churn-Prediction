"""Google sign-in for customers. The server checks Google's signed token itself."""
import os
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from sqlalchemy import select

from auth import hasher
from database import SessionLocal
from limit import signup_limit
from models import Company, CustomerRecord, User

CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
router = APIRouter(tags=["google"])
USE_PASSWORD = "This email already has an account. Please log in with your password."


class Token(BaseModel):
    credential: str = Field(max_length=4096)


class Details(BaseModel):
    phone: str = Field(pattern=r"^[6-9][0-9]{9}$")
    gender: str = Field(pattern=r"^(Female|Male)$")


def verify(credential):
    """Return who Google says this is, or refuse."""
    if not CLIENT_ID:
        raise HTTPException(503, "Google sign-in is not set up.")
    try:
        info = id_token.verify_oauth2_token(
            credential, google_requests.Request(), CLIENT_ID, clock_skew_in_seconds=10)
    except TransportError:
        raise HTTPException(503, "Google could not be reached. Please try again.")
    except (ValueError, GoogleAuthError):
        raise HTTPException(401, "Google sign-in failed. Please try again.")
    if not info.get("email") or info.get("email_verified") is not True:
        raise HTTPException(401, "Google has not verified this email.")
    return info


@router.get("/google-key")
def google_key():
    return {"key": CLIENT_ID}


@router.post("/auth/google")
def google_login(data: Token, request: Request):
    info = verify(data.credential)
    email = info["email"].strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            # No account yet: remember who this is until phone and gender arrive
            first = (info.get("given_name") or email.split("@")[0])[:50]
            name = f"{first} {info.get('family_name') or ''}".strip()[:100]
            request.session["google_new"] = {"email": email, "sub": info["sub"], "name": name}
            return {"next": "details", "name": name}
        record = db.scalar(select(CustomerRecord).where(CustomerRecord.user_id == user.id))
        # Only accounts that were created with this Google account may be opened
        if user.role != "customer" or record is None or record.details.get("google_sub") != info["sub"]:
            raise HTTPException(409, USE_PASSWORD)
        request.session["customer_id"] = user.id
        return {"next": "dashboard" if record.plan else "details_steps"}


@router.post("/auth/google/signup", dependencies=[Depends(signup_limit)])
def google_signup(data: Details, request: Request):
    new = request.session.get("google_new")
    if not new:
        raise HTTPException(401, "Please choose Continue with Google again.")
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == new["email"])):
            raise HTTPException(409, USE_PASSWORD)
        company = db.scalar(select(Company).where(Company.name == "DD Telecom Services"))
        if company is None:
            raise HTTPException(500, "Run seed.py first")
        # A random password nobody knows, so this account opens only through Google
        user = User(email=new["email"], password_hash=hasher.hash(secrets.token_urlsafe(32)),
                    role="customer", company_id=company.id)
        db.add(user)
        db.flush()
        db.add(CustomerRecord(user_id=user.id, company_id=company.id, name=new["name"], plan="",
                              details={"gender": data.gender, "phone": data.phone,
                                       "google_sub": new["sub"]}))
        db.commit()
        request.session["customer_id"] = user.id
    request.session.pop("google_new")
    return {"message": "Welcome"}
