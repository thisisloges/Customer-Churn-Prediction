"""Cloudflare Turnstile check. Without real keys, Cloudflare's always-pass test keys are used."""
import json, os
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import APIRouter, HTTPException, Request

SITE_KEY = os.getenv("TURNSTILE_SITE_KEY", "1x00000000000000000000AA")
SECRET_KEY = os.getenv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA")
router = APIRouter()


@router.get("/captcha-key")
def key():
    return {"key": SITE_KEY}


def human(request: Request):
    token = request.headers.get("x-captcha", "")
    if not token:
        raise HTTPException(400, "Please complete the human check and try again.")
    body = urlencode({"secret": SECRET_KEY, "response": token[:2048]}).encode()
    try:
        with urlopen("https://challenges.cloudflare.com/turnstile/v0/siteverify", body, timeout=8) as reply:
            passed = json.load(reply).get("success") is True
    except (OSError, ValueError):
        raise HTTPException(503, "The human check is unavailable. Check your internet and try again.")
    if not passed:
        raise HTTPException(400, "The human check failed. Please try again.")
