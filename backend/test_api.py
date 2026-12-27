import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

import auth
import main
import portal
from models import Base, Company, Feedback, User

CUSTOMER_A = {
    "gender": "Male",
    "senior_citizen": "No",
    "partner": "No",
    "dependents": "No",
    "tenure_months": 2,
    "monthly_charges": 53.85,
    "phone_service": "Yes",
    "multiple_lines": "No",
    "internet_service": "DSL",
    "online_security": "Yes",
    "online_backup": "Yes",
    "device_protection": "No",
    "tech_support": "No",
    "streaming_tv": "No",
    "streaming_movies": "No",
    "contract": "Month-to-month",
    "paperless_billing": "Yes",
    "payment_method": "Mailed check",
}

CUSTOMER_B = {**CUSTOMER_A, "dependents": "Yes", "tenure_months": 70, "contract": "Two year"}

HIGH_RISK = {
    **CUSTOMER_A,
    "tenure_months": 1,
    "monthly_charges": 95.0,
    "internet_service": "Fiber optic",
    "online_security": "No",
    "online_backup": "No",
    "payment_method": "Electronic check",
}

SIGNUP_DATA = {
    "first_name": "Asha",
    "last_name": "Demo",
    "email": "asha@example.com",
    "phone": "9876543210",
    "password": "password123",
    "gender": "Female",
}

PROFILE_DATA = {
    "age": 30,
    "partner": "Yes",
    "dependents": "No",
    "dependents_count": 0,
    "plan": "Standard",
    "addons": ["online_security", "streaming_tv"],
    "multiple_lines": "Yes",
    "contract": "One year",
    "payment_method": "Credit card (automatic)",
    "paperless_billing": "Yes",
    "consent": True,
}


def register(client, data=SIGNUP_DATA):
    assert client.post("/portal/signup", json=data).status_code == 200
    assert client.post("/portal/profile", json=PROFILE_DATA).status_code == 200


@pytest.fixture()
def test_db(tmp_path, monkeypatch):
    db_path = tmp_path / "test_churn.db"
    engine = create_engine(
        f"sqlite:///{db_path}", connect_args={"check_same_thread": False}
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, record):
        connection.execute("PRAGMA foreign_keys=ON")

    TestSession = sessionmaker(bind=engine)
    Base.metadata.create_all(engine)

    with TestSession() as db:
        demotel = Company(name="DD Telecom Services")
        samplenet = Company(name="MN Network Pvt Ltd")
        db.add_all([demotel, samplenet])
        db.flush()
        db.add(User(
            email="biz@samplenet.example",
            password_hash=auth.hasher.hash("bizpassword1"),
            role="business",
            company_id=samplenet.id,
        ))
        db.add(User(
            email="biz@demotel.example",
            password_hash=auth.hasher.hash("bizpassword2"),
            role="business",
            company_id=demotel.id,
        ))
        db.commit()

    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(auth, "SessionLocal", TestSession)
    monkeypatch.setattr(portal, "SessionLocal", TestSession)
    yield TestSession
    engine.dispose()


@pytest.fixture()
def client(test_db):
    with TestClient(main.app) as test_client:
        yield test_client


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "model_loaded": True}


@pytest.mark.parametrize(
    "customer, probability, label",
    [
        (CUSTOMER_A, 0.406, "Stay"),
        (CUSTOMER_B, 0.008, "Stay"),
        (HIGH_RISK, 0.909, "Churn"),
    ],
)
def test_predict(client, customer, probability, label):
    response = client.post("/predict", json=customer)
    assert response.status_code == 200
    body = response.json()
    assert body["churn_probability"] == pytest.approx(probability, abs=0.001)
    assert body["prediction"] == label
    assert body["threshold"] == 0.45


@pytest.mark.parametrize(
    "changes",
    [
        {"gender": "male"},
        {"contract": "Three year"},
        {"tenure_months": -1},
        {"monthly_charges": 0},
        {"internet_service": "No"},
        {"online_security": "No internet service"},
        {"phone_service": "No"},
        {"multiple_lines": "No phone service"},
    ],
)
def test_invalid_input(client, changes):
    response = client.post("/predict", json={**CUSTOMER_A, **changes})
    assert response.status_code == 422


def test_missing_field(client):
    customer = {key: value for key, value in CUSTOMER_A.items() if key != "gender"}
    response = client.post("/predict", json=customer)
    assert response.status_code == 422


def test_customer_signup_mine_and_bill_items(client):
    register(client)

    # Duplicate email rejected
    dup = client.post("/portal/signup", json=SIGNUP_DATA)
    assert dup.status_code == 409

    mine = client.get("/portal/mine")
    assert mine.status_code == 200
    body = mine.json()
    assert body["name"] == "Asha Demo"
    assert body["senior_citizen"] == "No"
    assert body["tenure_months"] == 0
    assert body["monthly_charges"] == 95.0  # 75 + 5 + 10 + 5
    items = body["bill_items"]
    assert items[0] == {"label": "Standard plan", "amount": 75.0}
    assert sum(item["amount"] for item in items) == pytest.approx(95.0)
    assert all(item["amount"] >= 0 for item in items)

    # Details can only be filled once
    assert client.post("/portal/profile", json=PROFILE_DATA).status_code == 409


def test_services_locked_until_details_filled(client):
    assert client.post("/portal/profile", json=PROFILE_DATA).status_code == 401
    assert client.post("/portal/signup", json=SIGNUP_DATA).status_code == 200
    assert client.get("/portal/mine").status_code == 409
    assert client.get("/portal/profile").json() == {"name": "Asha Demo", "complete": False}

    for bad in [{"consent": False}, {"age": 17}, {"plan": "Gold"}, {"dependents": "Yes"}]:
        assert client.post("/portal/profile", json={**PROFILE_DATA, **bad}).status_code == 422

    # Unfinished accounts are not listed for the business
    assert client.post("/auth/login", json={
        "email": "biz@demotel.example", "password": "bizpassword2", "portal": "business"
    }).status_code == 200
    assert client.get("/portal/customers").json() == []

    assert client.post("/portal/profile", json={**PROFILE_DATA, "age": 65}).status_code == 200
    body = client.get("/portal/mine").json()
    assert body["senior_citizen"] == "Yes"
    assert body["phone"] == "9876543210"


def test_bill_items_fallback_prevents_negative_base():
    items = portal.bill_items("Basic", {
        "online_security": "Yes",
        "online_backup": "Yes",
        "streaming_tv": "Yes",
        "multiple_lines": "Yes",
        "monthly_charges": 12.5,
    })
    assert len(items) == 1
    assert items[0]["amount"] == 12.5


def test_feedback_saved_with_company_and_scoped_to_customer(client, test_db):
    assert client.post("/portal/feedback", json={
        "rating": 5, "topic": "Billing", "message": "Clear bill."
    }).status_code == 401
    assert client.get("/portal/feedback").status_code == 401

    register(client)

    # Validation checks
    for bad in [
        {"rating": 0, "topic": "Billing", "message": "Too low rating"},
        {"rating": 6, "topic": "Billing", "message": "Too high rating"},
        {"rating": 4, "topic": "Unknown", "message": "Invalid topic"},
        {"rating": 4, "topic": "Billing", "message": "   "},
    ]:
        assert client.post("/portal/feedback", json=bad).status_code == 422

    first = client.post("/portal/feedback", json={
        "rating": 5, "topic": "Billing", "message": "Love the new bill breakdown."
    })
    assert first.status_code == 201
    second = client.post("/portal/feedback", json={
        "rating": 4, "topic": "Service quality", "message": "Fast connection all week."
    })
    assert second.status_code == 201

    listed = client.get("/portal/feedback")
    assert listed.status_code == 200
    assert [f["topic"] for f in listed.json()] == ["Service quality", "Billing"]

    # Confirm feedback is stored with DD Telecom Services company_id
    with test_db() as db:
        demotel = db.scalar(select(Company).where(Company.name == "DD Telecom Services"))
        stored = list(db.scalars(select(Feedback)))
        assert len(stored) == 2
        assert all(row.company_id == demotel.id for row in stored)

    # Another customer cannot see Asha's feedback
    assert client.post("/auth/logout?portal=customer").status_code == 200
    assert client.get("/portal/mine").status_code == 401
    other = {**SIGNUP_DATA, "first_name": "Ravi", "email": "ravi@example.com"}
    register(client, other)
    assert client.get("/portal/feedback").json() == []


def test_business_company_isolation(client):
    register(client)

    # Wrong password rejected
    assert client.post("/auth/login", json={
        "email": "biz@demotel.example", "password": "wrong", "portal": "business"
    }).status_code == 401

    # Customer cannot log into business portal
    assert client.post("/auth/login", json={
        "email": SIGNUP_DATA["email"], "password": SIGNUP_DATA["password"], "portal": "business"
    }).status_code == 401

    # MN Network Pvt Ltd business cannot see DD Telecom Services customers
    assert client.post("/auth/login", json={
        "email": "biz@samplenet.example", "password": "bizpassword1", "portal": "business"
    }).status_code == 200
    assert client.get("/portal/customers").json() == []

    # DD Telecom Services business sees Asha
    assert client.post("/auth/login", json={
        "email": "biz@demotel.example", "password": "bizpassword2", "portal": "business"
    }).status_code == 200
    customers = client.get("/portal/customers").json()
    assert [c["name"] for c in customers] == ["Asha Demo"]


def test_predict_needs_login():
    saved = main.app.dependency_overrides.pop(main.require_business, None)
    try:
        assert TestClient(main.app).post("/predict", json=CUSTOMER_A).status_code == 401
    finally:
        if saved:
            main.app.dependency_overrides[main.require_business] = saved


main.app.dependency_overrides[main.require_business] = lambda: None
