import pytest
from fastapi.testclient import TestClient

from main import app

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


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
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
