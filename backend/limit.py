"""Basic attempt limits, kept in memory. A server restart clears them."""
import time

from fastapi import HTTPException, Request

seen = {}


def clear():
    seen.clear()


def check(key, limit, window):
    now = time.monotonic()
    seen[key] = [t for t in seen.get(key, []) if now - t < window]
    if len(seen[key]) >= limit:
        raise HTTPException(429, "Too many attempts. Please try again in a few minutes.")


def address(request):
    return request.client.host if request.client else "unknown"


async def login_limit(request: Request):
    """5 wrong passwords for one account from one computer: wait 15 minutes."""
    try:
        data = await request.json()
    except ValueError:
        data = {}
    if not isinstance(data, dict):
        data = {}
    who = str(data.get("email") or data.get("company_id") or "").strip().lower()[:255]
    key = (request.url.path, address(request), who)
    check(key, 5, 15 * 60)
    try:
        yield
    except HTTPException as error:
        if error.status_code == 401:
            seen.setdefault(key, []).append(time.monotonic())
        raise
    else:
        seen.pop(key, None)


def signup_limit(request: Request):
    """5 sign-up attempts per hour from one computer."""
    key = ("signup", address(request))
    check(key, 5, 60 * 60)
    seen[key].append(time.monotonic())
