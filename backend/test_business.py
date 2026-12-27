from sqlalchemy import create_engine
from fastapi.testclient import TestClient

import business, database, main
from models import Company, User


def test_login_and_company_isolation(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 't.db'}", connect_args={"check_same_thread": False})
    database.Base.metadata.create_all(engine)
    database.SessionLocal.configure(bind=engine)
    business.engine, business.DB_PATH = engine, tmp_path / "t.db"
    try:
        with database.SessionLocal() as db:
            for name in ("DD Telecom Services", "MN Network Pvt Ltd"):
                company = Company(name=name)
                db.add(company)
                db.flush()
                db.add(User(email=f"{name}@x.in", password_hash=business.hasher.hash("secret123"),
                            role="business", company_id=company.id))
            db.commit()
        business.add_demo()
        client = TestClient(main.app)
        assert client.get("/biz/dashboard").status_code == 401
        assert client.post("/biz/login", json={"company_id": "DDY009", "password": "no"}).status_code == 401
        for code, total in (("DDY009", 240), ("MNSA20", 90)):
            assert client.post("/biz/login", json={"company_id": code, "password": "secret123"}).status_code == 200
            assert len(client.get("/biz/dashboard").json()["customers"]) == total
            found = client.get("/biz/customers").json()
            assert found["total"] == total and len(found["rows"]) == 8
            phone = found["rows"][0]["phone"]
            assert client.get("/biz/customers", params={"q": phone}).json()["total"] == 1
    finally:
        database.SessionLocal.configure(bind=database.engine)
