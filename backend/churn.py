import shutil
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import ForeignKey, String, inspect, select
from sqlalchemy.orm import Mapped, mapped_column

from auth import current_user
from database import DB_PATH, Base, SessionLocal, engine
from models import CustomerRecord
from portal import public
from schemas import COLUMN_NAMES, Customer

router = APIRouter(tags=["churn"])

# Back up the database once, before the offers table is first created
if DB_PATH.exists() and not inspect(engine).has_table("offers"):
    shutil.copy2(DB_PATH, DB_PATH.with_name(f"churn_before_offers_{datetime.now():%Y%m%d_%H%M%S}.db"))


class Offer(Base):
    __tablename__ = "offers"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"))
    text: Mapped[str] = mapped_column(String(100))
    sent: Mapped[datetime] = mapped_column(default=datetime.now)


class Send(BaseModel):
    id: int
    offer: str


class Ask(BaseModel):
    id: int | None = None
    details: Customer | None = None


def options(c):
    """(reason, offer or None, changes) for each thing worth testing."""
    bill = c["monthly_charges"]
    out = []
    if c["tenure_months"] < 24:
        out.append(("Still early in the relationship", None, {"tenure_months": c["tenure_months"] + 24}))
    if c["contract"] == "Month-to-month":
        out += [("No long-term commitment", "Move to a one-year contract", {"contract": "One year"}),
                ("Free to leave any month", "Move to a two-year contract", {"contract": "Two year"})]
    out.append(("The monthly bill weighs on them", "10% off the monthly bill", {"monthly_charges": bill * 0.9}))
    if "automatic" not in c["payment_method"]:
        out.append(("Pays by hand each month", "Set up automatic card payment",
                    {"payment_method": "Credit card (automatic)"}))
    for key, name in (("tech_support", "tech support"), ("online_security", "online security")):
        if c[key] == "No":
            out.append((f"No {name}", f"Add {name}", {key: "Yes", "monthly_charges": bill + 5}))
    return out


@router.post("/biz/risk")
def risk(data: Ask, request: Request):
    from main import model  # loaded when the server starts
    with SessionLocal() as db:
        user = current_user(db, request, "business")
        name, c = "New entry", data.details and data.details.model_dump()
        if data.id is not None:
            r = db.get(CustomerRecord, data.id)
            if r is None or r.company_id != user.company_id or not r.plan:
                raise HTTPException(404, "Customer not found")
            full = public(r)
            name = r.name.removesuffix(" (Demo)")
            c = {k: full[k] for k in COLUMN_NAMES}
    if c is None:
        raise HTTPException(422, "Choose a customer or enter details")
    opts = options(c)
    rows = [{COLUMN_NAMES[k]: v for k, v in x.items()} for x in [c] + [{**c, **o[2]} for o in opts]]
    p = model["pipeline"].predict_proba(pd.DataFrame(rows)[model["feature_columns"]])[:, 1]
    now = float(p[0])
    found = [{"reason": o[0], "offer": o[1], "after": float(q), "drop": now - float(q)}
             for o, q in zip(opts, p[1:]) if now - q >= 0.01]
    sent = []
    if data.id is not None:
        with SessionLocal() as db:
            uid = db.get(CustomerRecord, data.id).user_id
            sent = list(db.scalars(select(Offer.text).where(Offer.user_id == uid)))
    return {"name": name, "risk": now, "customer": c, "sent": sent,
            "factors": sorted(found, key=lambda f: -f["drop"])}


@router.post("/biz/offer")
def send(data: Send, request: Request):
    result = risk(Ask(id=data.id), request)  # checks login and company
    if int(result["risk"] * 100 + 0.5) < 60 or data.offer not in [f["offer"] for f in result["factors"] if f["offer"]]:
        raise HTTPException(409, "This offer is not available for this customer")
    with SessionLocal() as db:
        record = db.get(CustomerRecord, data.id)
        if db.scalar(select(Offer).where(Offer.user_id == record.user_id, Offer.text == data.offer)):
            return {"message": "Already on their dashboard"}
        db.add(Offer(user_id=record.user_id, company_id=record.company_id, text=data.offer))
        db.commit()
    return {"message": "Sent to their dashboard"}


@router.get("/portal/offers")
def my_offers(request: Request):
    with SessionLocal() as db:
        user = current_user(db, request, "customer")
        rows = db.scalars(select(Offer).where(Offer.user_id == user.id,
                          Offer.company_id == user.company_id).order_by(Offer.id.desc()))
        return [o.text for o in rows]


@router.get("/biz/callfirst")
def call_first(request: Request):
    from main import model
    with SessionLocal() as db:
        user = current_user(db, request, "business")
        rows = []
        for r in db.scalars(select(CustomerRecord).where(CustomerRecord.company_id == user.company_id)):
            full = public(r) if r.plan else {}
            if all(k in full for k in COLUMN_NAMES):
                rows.append((r.id, r.name.removesuffix(" (Demo)"), full))
    if not rows:
        return {"high": 0, "bill": 0, "top": []}
    frame = pd.DataFrame([{COLUMN_NAMES[k]: f[k] for k in COLUMN_NAMES} for _, _, f in rows])
    risks = model["pipeline"].predict_proba(frame[model["feature_columns"]])[:, 1]
    ranked = sorted(({"id": i, "name": n, "risk": float(p), "bill": f["monthly_charges"]}
                     for (i, n, f), p in zip(rows, risks)), key=lambda x: -x["risk"])
    high = [x for x in ranked if int(x["risk"] * 100 + 0.5) >= 60]
    return {"high": len(high), "bill": sum(x["bill"] for x in high), "top": ranked[:5]}
