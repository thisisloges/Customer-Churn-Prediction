"""Run once: backs up, removes hand-made accounts and creates the new ones."""
import shutil
from datetime import date, datetime, timedelta
from getpass import getpass

from sqlalchemy import delete, select

from business import CompanyCode, add_demo, ensure_codes
from churn import Offer
from database import DB_PATH, Base, SessionLocal, engine
from models import Company, CustomerRecord, Feedback, User
from portal import INTERNET_ADDONS, PLANS

# New company name, its old names, business email
COMPANIES = [("DD Telecom Services", ("AuroraTel", "DemoTel"), "admin@ddtelecom.example"),
             ("MN Network Pvt Ltd", ("NovaNet", "SampleNet"), "admin@mnnetwork.example")]
# Name, email, mobile, company, gender, age, plan, contract, payment, months
CUSTOMERS = [
    ("Logeswaran B", "loges2007@gmail.com", "9876500001", 0, "Male", 19, "Basic", "Month-to-month", "Electronic check", 2),
    ("Devi S", "devi1982@gmail.com", "9876500002", 0, "Female", 44, "Premium", "One year", "Credit card (automatic)", 30),
    ("Bala P", "bala1977@gmail.com", "9876500003", 1, "Male", 49, "Standard", "Month-to-month", "Mailed check", 8),
]

print("This removes every account you made yourself, with its feedback and offers.")
if input("Type YES to continue: ") != "YES":
    raise SystemExit("Nothing changed.")
password = input("Password for all the new accounts: ")
if len(password) < 8:
    raise SystemExit("Use 8 or more characters. Nothing changed.")

backup = DB_PATH.with_name(f"churn_before_accounts_{datetime.now():%Y%m%d_%H%M%S}.db")
shutil.copy2(DB_PATH, backup)
print("Backup:", backup.name)
Base.metadata.create_all(engine)
# Imported here so the hash settings match the app
from auth import hasher

with SessionLocal() as db:
    mine = list(db.scalars(select(User).where(~User.email.endswith("@example.invalid"))))
    for user in mine:
        print("Removing:", user.email)
        for table in (Offer, Feedback, CustomerRecord):
            db.execute(delete(table).where(table.user_id == user.id))
        db.delete(user)
    db.flush()

    companies = []
    for name, old_names, email in COMPANIES:
        company = db.scalar(select(Company).where(Company.name.in_((name, *old_names))))
        if company is None:
            company = Company(name=name)
            db.add(company)
        company.name = name
        db.flush()
        db.execute(delete(CompanyCode).where(CompanyCode.company_id == company.id))
        db.add(User(email=email, password_hash=hasher.hash(password), role="business", company_id=company.id))
        companies.append(company)

    for name, email, phone, index, gender, age, plan, contract, payment, months in CUSTOMERS:
        company = companies[index]
        internet, price = PLANS[plan]
        user = User(email=email, password_hash=hasher.hash(password), role="customer", company_id=company.id)
        db.add(user)
        db.flush()
        details = {a: "No" for a in INTERNET_ADDONS}
        details.update(gender=gender, phone=phone, age=age, senior_citizen="No", partner="No",
                       dependents="No", dependents_count=0, multiple_lines="No", phone_service="Yes",
                       internet_service=internet, contract=contract, payment_method=payment,
                       paperless_billing="Yes", monthly_charges=price, tenure_months=months, consent=True)
        db.add(CustomerRecord(user_id=user.id, company_id=company.id, name=name, plan=plan,
                              details=details, joined=date.today() - timedelta(days=months * 31)))

    for record in db.scalars(select(CustomerRecord)):
        record.name = record.name.removesuffix(" (Demo)")
    db.commit()
    ensure_codes(db)
add_demo()
print("Done. Company IDs: DDY009 and MNSA20")
