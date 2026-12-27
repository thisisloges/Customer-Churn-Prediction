"""Run once: backs up the database, renames the companies and adds more customers."""
import shutil
from datetime import datetime

from sqlalchemy import delete, select

from business import CODES, CompanyCode, add_demo, ensure_codes
from database import DB_PATH, SessionLocal
from models import Company, CustomerRecord

shutil.copy2(DB_PATH, DB_PATH.with_name(f"churn_before_upgrade_{datetime.now():%Y%m%d_%H%M%S}.db"))
with SessionLocal() as db:
    for old, new in {"DemoTel": "AuroraTel", "SampleNet": "NovaNet"}.items():
        company = db.scalar(select(Company).where(Company.name == old))
        if company:
            company.name = new
            db.execute(delete(CompanyCode).where(CompanyCode.company_id == company.id))
    for record in db.scalars(select(CustomerRecord)):
        record.name = record.name.removesuffix(" (Demo)")
    db.commit()
    ensure_codes(db)
add_demo()
