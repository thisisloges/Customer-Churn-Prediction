from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from auth import current_user, hasher
from captcha import human
from limit import signup_limit
from database import SessionLocal
from models import Company, CustomerRecord, Feedback, User
from schemas import INTERNET_ADDONS, Customer

router = APIRouter(prefix="/portal", tags=["portal"])

# Plans and prices (US dollars, to match the training data)
PLANS = {"Basic": ("DSL", 50), "Standard": ("Fiber optic", 75), "Premium": ("Fiber optic", 95)}
ADDON_PRICE = {name: 10 if name.startswith("streaming") else 5 for name in INTERNET_ADDONS}
ADDON_LABELS = {
    "online_security": "Online security",
    "online_backup": "Online backup",
    "device_protection": "Device protection",
    "tech_support": "Tech support",
    "streaming_tv": "Streaming TV",
    "streaming_movies": "Streaming movies",
}
FEEDBACK_TOPICS = Literal["Service quality", "Billing", "Plans & offers", "Website", "Other"]


class FeedbackInput(BaseModel):
    rating: int = Field(ge=1, le=5)
    topic: FEEDBACK_TOPICS
    message: str = Field(min_length=3, max_length=1000)

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Please write at least 3 characters.")
        return cleaned


def bill_items(plan: str, details: dict) -> list[dict]:
    items = [
        {"label": ADDON_LABELS[name], "amount": round(float(ADDON_PRICE[name]), 2)}
        for name in INTERNET_ADDONS
        if details.get(name) == "Yes"
    ]
    if details.get("multiple_lines") == "Yes":
        items.append({"label": "Extra phone line", "amount": 5.0})
    total = round(float(details.get("monthly_charges", 0)), 2)
    base_amount = round(total - sum(item["amount"] for item in items), 2)
    if base_amount >= 0:
        items.insert(0, {"label": f"{plan} plan", "amount": base_amount})
    else:
        items = [{"label": f"{plan} plan & services", "amount": max(total, 0.0)}]
    return items


def serialize_feedback(entry: Feedback) -> dict:
    return {
        "id": entry.id,
        "rating": entry.rating,
        "topic": entry.topic,
        "message": entry.message,
        "created_at": entry.created_at.strftime("%Y-%m-%d"),
    }


class SignUp(BaseModel):
    first_name: str = Field(min_length=1, max_length=50)
    last_name: str = Field(min_length=1, max_length=49)
    email: str = Field(max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str = Field(pattern=r"^[6-9][0-9]{9}$")
    password: str = Field(min_length=8, max_length=128)
    gender: Literal["Female", "Male"]

    @field_validator("first_name", "last_name", mode="before")
    @classmethod
    def strip_names(cls, value):
        return value.strip() if isinstance(value, str) else value


class Profile(BaseModel):
    age: int = Field(ge=18, le=110)
    partner: Literal["Yes", "No"]
    dependents: Literal["Yes", "No"]
    dependents_count: int = Field(0, ge=0, le=10)
    plan: Literal["Basic", "Standard", "Premium"]
    addons: list[str] = []
    multiple_lines: Literal["Yes", "No"]
    contract: Literal["Month-to-month", "One year", "Two year"]
    payment_method: Literal["Bank transfer (automatic)", "Credit card (automatic)",
                            "Electronic check", "Mailed check"]
    paperless_billing: Literal["Yes", "No"]
    consent: Literal[True]


def my_record(db, request):
    user = current_user(db, request, "customer")
    record = db.scalar(select(CustomerRecord).where(CustomerRecord.user_id == user.id))
    if record is None:
        raise HTTPException(404, "No profile found")
    return record


@router.post("/signup", dependencies=[Depends(human), Depends(signup_limit)])
def signup(data: SignUp, request: Request):
    email = data.email.strip().lower()
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email)):
            raise HTTPException(409, "This email is already registered. Please log in.")
        company = db.scalar(select(Company).where(Company.name == "DD Telecom Services"))
        if company is None:
            raise HTTPException(500, "Run seed.py first")
        user = User(email=email, password_hash=hasher.hash(data.password),
                    role="customer", company_id=company.id)
        db.add(user)
        db.flush()
        # An empty plan means the details step is still to be filled
        db.add(CustomerRecord(user_id=user.id, company_id=company.id,
                              name=f"{data.first_name} {data.last_name}", plan="",
                              details={"gender": data.gender, "phone": data.phone}))
        db.commit()
        request.session["customer_id"] = user.id
    return {"message": "Welcome"}


@router.get("/profile")
def profile_status(request: Request):
    with SessionLocal() as db:
        record = my_record(db, request)
        return {"name": record.name, "complete": bool(record.plan)}


@router.post("/profile")
def complete_profile(data: Profile, request: Request):
    internet, price = PLANS[data.plan]
    chosen = set(data.addons) & set(INTERNET_ADDONS)
    price += sum(ADDON_PRICE[a] for a in chosen) + (5 if data.multiple_lines == "Yes" else 0)
    if data.dependents == "Yes" and data.dependents_count < 1:
        raise HTTPException(422, "Please enter how many people depend on you.")
    count = data.dependents_count if data.dependents == "Yes" else 0
    with SessionLocal() as db:
        record = my_record(db, request)
        if record.plan:
            raise HTTPException(409, "Your details are already saved.")
        fields = data.model_dump(include={"partner", "dependents", "multiple_lines",
                                          "contract", "payment_method", "paperless_billing"})
        fields.update({a: "Yes" if a in chosen else "No" for a in INTERNET_ADDONS})
        details = Customer(**fields, gender=record.details["gender"],
                           senior_citizen="Yes" if data.age >= 65 else "No",
                           internet_service=internet, phone_service="Yes",
                           tenure_months=0, monthly_charges=price).model_dump()
        record.plan = data.plan
        record.details = {**record.details, **details, "age": data.age,
                          "dependents_count": count, "consent": True}
        db.commit()
    return {"message": "Saved"}


def months_since(start):
    today = date.today()
    months = (today.year - start.year) * 12 + today.month - start.month
    return max(months - (today.day < start.day), 0)


def public(record):
    return {"name": record.name, "plan": record.plan, "joined": str(record.joined),
            **{k: v for k, v in record.details.items() if k != "google_sub"}, "tenure_months": months_since(record.joined)}


@router.get("/mine")
def mine(request: Request):
    with SessionLocal() as db:
        record = my_record(db, request)
        if not record.plan:
            raise HTTPException(409, "Please fill in your details first.")
        return {**public(record), "bill_items": bill_items(record.plan, record.details)}


@router.post("/feedback", status_code=201)
def submit_feedback(data: FeedbackInput, request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, "customer")
        entry = Feedback(
            user_id=user.id,
            company_id=user.company_id,
            rating=data.rating,
            topic=data.topic,
            message=data.message,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return serialize_feedback(entry)


@router.get("/feedback")
def my_feedback(request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, "customer")
        query = (
            select(Feedback)
            .where(Feedback.user_id == user.id, Feedback.company_id == user.company_id)
            .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        )
        return [serialize_feedback(entry) for entry in db.scalars(query)]


@router.get("/customers")
def customers(request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, "business")
        query = select(CustomerRecord).where(CustomerRecord.company_id == user.company_id)
        return [public(r) for r in db.scalars(query) if r.plan]
