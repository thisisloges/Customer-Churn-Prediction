# TeleInfo: brief for the coding agent (version 2, "Signal")

## How to work
- First read the whole project and PROGRESS.md. Report what works, what is broken and your plan for the next stage. Change nothing yet.
- Do ONE stage at a time. Explain it simply (I am a beginner), wait for my approval, then code.
- We improve by trial and error: build a small working version, let me try it, then refine from my feedback before the next stage.
- After each stage: run the tests, check the pages, tell me how to verify, update PROGRESS.md and stop.
- Reuse existing code. Ask before deleting files or adding a framework.
- Never read out, print, share or commit secret.key, churn.db, passwords or API secrets.
- No git push, history rewrite, database reset or data deletion without my approval.
- Before changing database tables, back up churn.db (copy only, do not open or commit it) and keep existing accounts working.
- Never claim something works unless you ran it.

## Stack
- Windows, PowerShell, Python 3.13, venv/ in the project root.
- FastAPI (backend/), plain HTML/CSS/JS (frontend/), SQLite + SQLAlchemy.
- Run from backend/: `python -m uvicorn main:app --reload`. Test: `python -m pytest -q`.
- Keep scikit-learn 1.6.1 and xgboost 3.4.1.
- Model: backend/CusChurnPred.joblib (18 features in schemas.py, threshold 0.45). Never retrain or modify it.

## Product
A SaaS-style platform sold to telecom businesses. Customers see a helpful service site. Businesses use the same details to see who may leave.

## Design: "Signal"
- Tagline: "Every connection tells a story."
- One glowing gold signal line ties the pages together.
- Elegant, simple, interactive. Different soft gradient for public, customer and business pages. Navy buttons with gold glow.
- Works on phone and desktop. Friendly errors. Respect the reduced-motion setting.
- Public and customer pages NEVER mention churn, risk or retention.
- No page mentions models, AI or accuracy. Label simulated data, prices and offers as demo data.
- Logins open in the SAME tab, with a navigation bar.

## Stages
1. **Public pages.** Home: brand, tagline, animated signal with sample metrics, switchable between "Your service" and "Your business" (no churn figures). About section on scroll. Then "Which end of the line are you?": "I use the service" (customer login) or "I run the service" (business login).
2. **Sign-up and profile.** Sign-up asks only name, age, email, phone, password and consent. Returning users see "Welcome back". After first login, a mandatory pop-up "Complete your signal": 5-7 fields per step, signal bars show progress, each step says why we ask and how the data is used (including by the provider to improve service and send offers). Collect what the 18 features need; do not ask for values that can be calculated (tenure from joining date, charges from plan, senior status as age 65+).
3. **Customer dashboard.** Plan at the centre with services around it; plan name, validity and services. Charts that animate into an explanatory ring when clicked. Suggestions, other plans and the existing feedback form.
4. **Business "Signal Room" and security.** Customers as points of light grouped by risk, plus a list. Clicking one shows likely to leave/stay, a gauge (Low under 30%, Medium 30-59%, High 60%+), main factors (XGBoost pred_contribs) and comparison with similar customers. Save each prediction with date and model version. Charts for preferred login method and services. About and Contact Customers sections. Require business login for /predict and all business data, filter by company_id, retire index.html.
5. **What-if and offers.** Let the business try a different contract, price or service and see the estimated change in risk. Call it an estimate, not a guarantee. "Send offer" at 60%+, marked "Urgent" at 80%+. The offer is editable, saved and shown on that customer's dashboard.
6. **CAPTCHA (Cloudflare Turnstile) and Google sign-in,** verified on the server. Google creates customer accounts only. Guide me through getting keys; keep them out of Git.
7. **Finish.** Full tests, README, requirements, demo script.

**Later, only if time allows:** CSV/Excel upload, report download, analytics from Telco_customer_churn.xlsx (keep churn score, label and reason out of predictions), deployment.

If time is short: stages 1-4, then a short version of stage 7.

## Demo flow that must work
Ravi signs up, completes his profile and sees his dashboard. The business finds Ravi, checks his risk, tries a what-if and sends an offer. Ravi sees it.

## Design direction (replaces earlier tagline and home layout)
- Telecom web service feel, inspired by MyJio, with TeleInfo's own branding.
- Tagline: Closer on every line. Opening animation, connected-people artwork, quick tiles, plan cards.
- Order: home, then customer login and sign-up, then business side.
- Keep home.html, home.css and home.js unless the user asks for changes.

Home update: plan cards belong on the customer dashboard, not the home page.
