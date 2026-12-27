from getpass import getpass

from pwdlib import PasswordHash
from sqlalchemy import select

from database import SessionLocal, engine
from models import Base, Company, User

ACCOUNTS = {
    "DD Telecom Services": "demotelpvtltd@gmail.com",
    "MN Network Pvt Ltd": "admin@samplenet.example",
}


def seed(password):
    Base.metadata.create_all(engine)
    hasher = PasswordHash.recommended()

    # A session is one conversation with the database
    with SessionLocal() as db:
        for company_name, email in ACCOUNTS.items():
            company = db.scalar(select(Company).where(Company.name == company_name))
            if company is None:
                company = Company(name=company_name)
                db.add(company)
                db.flush()  # gives the new company its id

            if db.scalar(select(User).where(User.email == email)) is None:
                db.add(User(
                    email=email,
                    password_hash=hasher.hash(password),
                    role="business",
                    company_id=company.id,
                ))
                print("Created", email)
            else:
                print("Already exists", email)

        db.commit()  # saves everything


if __name__ == "__main__":
    password = getpass("Choose a demo password (8+ characters): ")
    if len(password) < 8:
        raise SystemExit("Password too short. Nothing was saved.")
    seed(password)