from contextlib import asynccontextmanager
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from schemas import COLUMN_NAMES, Customer, Prediction

MODEL_PATH = Path(__file__).parent / "CusChurnPred.joblib"
model = {}


@asynccontextmanager
async def lifespan(app):
    model.update(joblib.load(MODEL_PATH))
    yield
    model.clear()


app = FastAPI(title="Customer Churn Prediction API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": bool(model)}


@app.post("/predict", response_model=Prediction)
def predict(customer: Customer):
    row = {COLUMN_NAMES[key]: value for key, value in customer.model_dump().items()}
    df = pd.DataFrame([row])[model["feature_columns"]]
    probability = float(model["pipeline"].predict_proba(df)[0, 1])
    label = "Churn" if probability >= model["threshold"] else "Stay"
    return Prediction(
        churn_probability=probability,
        prediction=label,
        threshold=model["threshold"],
    )
