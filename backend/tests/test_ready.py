from sqlalchemy.exc import OperationalError

from app.database import get_db
from app.main import app


def test_ready_when_database_is_reachable(client):
    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "ok"}


def test_ready_returns_503_when_database_is_down(client):
    class BrokenSession:
        def execute(self, *args, **kwargs):
            raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    def broken_get_db():
        yield BrokenSession()

    app.dependency_overrides[get_db] = broken_get_db

    response = client.get("/ready")

    assert response.status_code == 503
    assert response.json() == {
        "detail": {"status": "unavailable", "database": "unreachable"}
    }
