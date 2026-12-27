import secrets, shutil, sys
from datetime import date, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, String, select
from sqlalchemy.orm import Mapped, mapped_column

from auth import DUMMY_HASH, current_user, hasher
from captcha import human
from limit import login_limit
from database import DB_PATH, Base, SessionLocal, engine
from models import Company, CustomerRecord, Feedback, User
from portal import ADDON_PRICE, PLANS, public

router = APIRouter(prefix="/biz", tags=["business"])
CODES = {"DD Telecom Services": "DDY009", "MN Network Pvt Ltd": "MNSA20"}


class CompanyCode(Base):
    __tablename__ = "company_codes"
    code: Mapped[str] = mapped_column(String(20), primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), unique=True)


class Login(BaseModel):
    company_id: str = Field(max_length=20)
    password: str = Field(max_length=128)


def view(r):
    """A customer as partners see it."""
    d = public(r)
    return {**d, "id": r.id, "cid": f"TI-{r.id:06d}", "name": r.name.removesuffix(" (Demo)"),
            "phone": d.get("phone") or (f"90000{r.id:05d}" if d.get("demo") else "")}


@router.get("/customers")
def search(request: Request, q: str = "", plan: str = "", contract: str = "", years: int = 0, page: int = 1):
    with SessionLocal() as db:
        user = current_user(db, request, "business")
        rows = [view(r) for r in db.scalars(select(CustomerRecord).where(
            CustomerRecord.company_id == user.company_id).order_by(CustomerRecord.joined)) if r.plan]
    q = q.strip().lower()
    rows = [c for c in rows if (not q or any(q in str(c[k]).lower() for k in ("name", "phone", "cid")))
            and plan in ("", c["plan"]) and contract in ("", c.get("contract"))
            and c["tenure_months"] >= years * 12]
    start = (max(page, 1) - 1) * 8
    return {"total": len(rows), "rows": rows[start:start + 8]}


def ensure_codes(db):
    for company in db.scalars(select(Company)):
        code = CODES.get(company.name)
        if code and db.get(CompanyCode, code) is None:
            db.add(CompanyCode(code=code, company_id=company.id))
    db.commit()


@router.post("/login", dependencies=[Depends(login_limit), Depends(human)])
def login(data: Login, request: Request):
    with SessionLocal() as db:
        ensure_codes(db)
        link = db.get(CompanyCode, data.company_id.strip().upper())
        user = link and db.scalar(select(User).where(
            User.company_id == link.company_id, User.role == "business"))
        valid = hasher.verify(data.password, user.password_hash if user else DUMMY_HASH)
        if not (user and valid):
            raise HTTPException(401, "Wrong Company ID or password")
        request.session["business_id"] = user.id
        return {"message": "Welcome"}


@router.get("/dashboard")
def dashboard(request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, "business")
        records = db.scalars(select(CustomerRecord).where(
            CustomerRecord.company_id == user.company_id)).all()
        names = {r.user_id: r.name.removesuffix(" (Demo)") for r in records}
        notes = db.scalars(select(Feedback).where(Feedback.company_id == user.company_id)
                           .order_by(Feedback.created_at.desc()))
        return {
            "company": db.get(Company, user.company_id).name,
            "customers": [view(r) for r in records if r.plan],
            "feedback": [{"name": names.get(f.user_id, "Customer"), "rating": f.rating,
                          "topic": f.topic, "message": f.message,
                          "date": f.created_at.strftime("%d %b %Y")} for f in notes],
        }


def add_demo():
    """Adds labelled demo customers. They cannot log in."""
    if DB_PATH.exists():
        backup = DB_PATH.with_name(f"churn_before_seed_{datetime.now():%Y%m%d_%H%M%S}.db")
        shutil.copy2(DB_PATH, backup)
        print("Backup:", backup.name)
    Base.metadata.create_all(engine)
    locked = hasher.hash(secrets.token_hex(32))
    first = "Asha Arun Divya Kiran Meena Nikhil Priya Rahul Sneha Vikram Farah Joel Anita Karthik Lakshmi Mohan Neha Ravi Swathi Imran Deepa Ganesh Harini Sanjay".split()
    last = "Kumar Rao Iyer Das Nair Shah Menon Reddy Gupta Pillai Khan Bose".split()
    topics = ["Service quality", "Billing", "Plans & offers", "Website", "Other"]
    words = ["Calls drop in the evening.", "My bill was higher than expected.",
             "I would like a cheaper yearly plan.", "The website is easy to use.",
             "Support solved my problem quickly."]
    with SessionLocal() as db:
        for company in db.scalars(select(Company).where(Company.name.in_(CODES))).all():
            total = 240 if company.name == "DD Telecom Services" else 90
            for i in range(total):
                email = f"demo{i}.{company.id}@example.invalid"
                if db.scalar(select(User).where(User.email == email)):
                    continue
                user = User(email=email, password_hash=locked, role="customer", company_id=company.id)
                db.add(user)
                db.flush()
                plan = ["Basic", "Standard", "Premium"][(i * 7 + i // 5) % 3]
                internet, price = PLANS[plan]
                addons = {a: "Yes" if (i * 3 + n * 5) % 7 < 3 else "No" for n, a in enumerate(ADDON_PRICE)}
                age = 19 + (i * 13) % 60
                details = dict(
                    gender=["Female", "Male"][i % 2], age=age, demo=True,
                    senior_citizen="Yes" if age >= 65 else "No",
                    partner=["Yes", "No"][(i // 3) % 2], dependents=["No", "No", "Yes"][i % 3],
                    phone_service="Yes", multiple_lines=["No", "Yes"][(i // 4) % 2],
                    internet_service=internet, paperless_billing=["Yes", "No"][(i // 5) % 2],
                    contract=["Month-to-month", "Month-to-month", "One year", "Two year"][(i * 5 + i // 7) % 4],
                    payment_method=["Electronic check", "Mailed check", "Bank transfer (automatic)",
                                    "Credit card (automatic)"][(i + i // 6) % 4],
                    monthly_charges=price + sum(ADDON_PRICE[a] for a, v in addons.items() if v == "Yes"),
                    **addons)
                db.add(CustomerRecord(user_id=user.id, company_id=company.id, plan=plan, details=details,
                                      name=f"{first[i % len(first)]} {last[(i // 2 + i // len(first)) % len(last)]}",
                                      joined=date.today() - timedelta(days=(i * 37) % 1500)))
                if i % 3 == 1:
                    praise = ["Network is clear and steady.", "Billing is simple to follow.", "Good value for the price.", "Support was quick and kind.", "Very happy with the speed."]
                    db.add(Feedback(user_id=user.id, company_id=company.id, rating=4 if i % 9 == 1 else 5,
                                    topic=topics[i % 5], message=praise[i % 5]))
                if i % 6 == 0:
                    db.add(Feedback(user_id=user.id, company_id=company.id, rating=1 + (i // 6) % 5,
                                    topic=topics[(i // 6) % 5], message=words[(i // 6) % 5]))
        db.commit()
    print("Customers ready.")


if __name__ == "__main__" and sys.argv[1:] == ["demo"]:
    add_demo()
