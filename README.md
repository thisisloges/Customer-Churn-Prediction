# Customer Churn Prediction API

FastAPI backend for the churn model (`CusChurnPred.joblib`). Needs Python 3.11 to 3.13.
Keep the model file in the same folder as `main.py`.

## Setup

```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

On Windows use `venv\Scripts\activate` instead of the `source` line.

## Run

```bash
uvicorn main:app --reload
```

Open http://127.0.0.1:8000/docs to try the API in the browser.

## Test

```bash
pytest -v
```

## Endpoints

- `GET /health` checks that the server is up and the model is loaded.
- `POST /predict` returns `churn_probability`, `prediction` and `threshold`.

Example body for `/predict`:

```json
{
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
  "payment_method": "Mailed check"
}
```
