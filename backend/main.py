import os
from contextlib import asynccontextmanager
from pathlib import Path

import joblib
import pandas as pd
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from auth import SECRET_KEY, current_user, router as auth_router
from database import SessionLocal
from business import router as business_router
from churn import router as churn_router
from account import router as account_router
from captcha import human, router as captcha_router
from google_login import router as google_router
from database import engine
from models import Base
from portal import router as portal_router
from schemas import COLUMN_NAMES, Customer, Prediction

MODEL_PATH = Path(__file__).parent / "CusChurnPred.joblib"
model = {}


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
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
app.add_middleware(
    SessionMiddleware,
    secret_key=SECRET_KEY,
    same_site="lax",
    https_only=bool(os.getenv("RENDER")),  # Render sets this
    max_age=8 * 60 * 60,  # login lasts 8 hours
)
@app.middleware("http")
async def no_stale_pages(request, call_next):
    # The browser must check for a newer file before reusing a saved one
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    # Google asks for this when testing on http://localhost
    response.headers["Referrer-Policy"] = "no-referrer-when-downgrade"
    return response


app.include_router(auth_router)
app.include_router(portal_router)
app.include_router(business_router)
app.include_router(churn_router)
app.include_router(account_router)
app.include_router(captcha_router)
app.include_router(google_router)


@app.get("/index.html", include_in_schema=False)
def old_page():
    return FileResponse(Path(__file__).parent.parent / "frontend" / "home.html")


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": bool(model)}


def require_business(request: Request):
    with SessionLocal() as db:
        current_user(db, request, "business")


@app.post("/predict", response_model=Prediction, dependencies=[Depends(require_business)])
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


FRONTEND_DIR = Path(__file__).parent.parent / "frontend"


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(FRONTEND_DIR / "home.html")


# Keep this last, so it doesn't hide the routes above
app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")