from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select

from auth import current_user, hasher
from database import SessionLocal
from models import CustomerRecord

router = APIRouter(prefix="/account", tags=["account"])


class Profile(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(pattern=r"^[6-9][0-9]{9}$")


class Password(BaseModel):
    portal: Literal["customer", "business"]
    current: str = Field(max_length=128)
    new: str = Field(min_length=8, max_length=128)


def mine(db, request):
    user = current_user(db, request, "customer")
    record = db.scalar(select(CustomerRecord).where(CustomerRecord.user_id == user.id))
    if record is None:
        raise HTTPException(404, "Please finish your details first")
    return record


@router.get("/profile")
def read(request: Request):
    with SessionLocal() as db:
        record = mine(db, request)
        return {"name": record.name, "phone": record.details.get("phone", ""),
                "google": "google_sub" in record.details}


@router.post("/profile")
def save(data: Profile, request: Request):
    with SessionLocal() as db:
        record = mine(db, request)
        record.name = data.name.strip()
        record.details = {**record.details, "phone": data.phone}
        db.commit()
    return {"message": "Saved"}


@router.post("/password")
def password(data: Password, request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, data.portal)
        if not hasher.verify(data.current, user.password_hash):
            raise HTTPException(400, "Current password is wrong")
        user.password_hash = hasher.hash(data.new)
        db.commit()
    return {"message": "Password changed"}
