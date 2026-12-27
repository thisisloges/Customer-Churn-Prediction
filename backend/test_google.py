import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

import database
import google_login
import main
from models import Company, User

PERSON = {"email": "new@example.com", "email_verified": True, "sub": "111",
          "given_name": "Asha", "family_name": "Demo"}
DETAILS = {"phone": "9876543210", "gender": "Female"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'g.db'}", connect_args={"check_same_thread": False})
    database.Base.metadata.create_all(engine)
    database.SessionLocal.configure(bind=engine)
    with database.SessionLocal() as db:
        db.add(Company(name="DD Telecom Services"))
        db.commit()
    monkeypatch.setattr(google_login, "verify", lambda credential: dict(PERSON))
    yield TestClient(main.app)
    database.SessionLocal.configure(bind=database.engine)


def sign_in(client):
    return client.post("/auth/google", json={"credential": "x"})


def test_new_person_gives_details_then_can_return(client):
    assert sign_in(client).json()["next"] == "details"
    assert client.post("/auth/google/signup", json=DETAILS).status_code == 200
    assert client.get("/portal/profile").json()["name"] == "Asha Demo"
    assert client.get("/account/profile").json()["google"] is True
    client.post("/auth/logout?portal=customer")
    assert sign_in(client).json()["next"] == "details_steps"


def test_password_account_is_not_opened(client):
    with database.SessionLocal() as db:
        db.add(User(email=PERSON["email"], password_hash="unused", role="customer", company_id=1))
        db.commit()
    assert sign_in(client).status_code == 409
    assert client.get("/portal/profile").status_code == 401


def test_details_need_google_first(client):
    assert client.post("/auth/google/signup", json=DETAILS).status_code == 401
