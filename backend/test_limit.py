from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

import limit


def test_login_pauses_after_five_wrong():
    app = FastAPI()

    @app.post("/login", dependencies=[Depends(limit.login_limit)])
    def login(data: dict):
        if data["password"] != "right":
            raise HTTPException(401)

    client = TestClient(app)

    def attempt(email, password):
        return client.post("/login", json={"email": email, "password": password}).status_code

    assert [attempt("a@x.in", "bad") for _ in range(5)] == [401] * 5
    assert attempt("a@x.in", "right") == 429
    assert attempt("b@x.in", "right") == 200


def test_signup_limit():
    app = FastAPI()

    @app.post("/signup", dependencies=[Depends(limit.signup_limit)])
    def signup():
        return {}

    client = TestClient(app)
    assert [client.post("/signup").status_code for _ in range(6)] == [200] * 5 + [429]
