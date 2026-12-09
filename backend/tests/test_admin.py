import pytest

from app import auth
from app.auth import get_current_user, require_admin
from app.main import app

from tests.conftest import TEST_CLERK_ID
from tests.test_quiz import make_lesson


@pytest.fixture
def admin(client):
    app.dependency_overrides[require_admin] = lambda: "admin"
    yield client
    app.dependency_overrides.pop(require_admin, None)


def question_body(prompt="Q?"):
    return {
        "prompt": prompt,
        "options": [
            {"text": "right", "is_correct": True},
            {"text": "wrong", "is_correct": False},
        ],
    }


# --- /me admin flag --------------------------------------------------------

def test_me_reports_non_admin(client, monkeypatch):
    monkeypatch.setattr(auth, "ADMIN_CLERK_IDS", set())

    assert client.get("/me").json()["is_admin"] is False


def test_me_reports_admin(client, monkeypatch):
    monkeypatch.setattr(auth, "ADMIN_CLERK_IDS", {TEST_CLERK_ID})

    assert client.get("/me").json()["is_admin"] is True


def test_admin_list_ids_grant_access_through_real_require_admin(
    client, db_session, monkeypatch
):
    # No require_admin override here: the real check against ADMIN_CLERK_IDS runs.
    monkeypatch.setattr(auth, "ADMIN_CLERK_IDS", {TEST_CLERK_ID})

    assert client.get("/admin/lessons").status_code == 200


# --- access rules ----------------------------------------------------------

def test_new_admin_endpoints_forbid_non_admins(client, db_session, monkeypatch):
    monkeypatch.setattr(auth, "ADMIN_CLERK_IDS", set())
    lesson = make_lesson(db_session)

    assert client.get("/admin/lessons").status_code == 403
    assert client.post(
        f"/lessons/{lesson.id}/questions/reorder", json={"question_ids": [1]}
    ).status_code == 403


def test_lesson_writes_forbid_non_admins(client, db_session, monkeypatch):
    monkeypatch.setattr(auth, "ADMIN_CLERK_IDS", set())
    lesson = make_lesson(db_session)
    body = {"title": "T", "description": "", "content": "C", "xp_reward": 1}

    assert client.post("/lessons", json=body).status_code == 403
    assert client.patch(f"/lessons/{lesson.id}", json={"title": "x"}).status_code == 403
    assert client.delete(f"/lessons/{lesson.id}").status_code == 403


def test_admin_endpoints_require_sign_in(client):
    original = app.dependency_overrides.pop(get_current_user, None)
    try:
        assert client.get("/admin/lessons").status_code == 401
        assert client.post(
            "/lessons/1/questions/reorder", json={"question_ids": [1]}
        ).status_code == 401
    finally:
        if original is not None:
            app.dependency_overrides[get_current_user] = original


# --- GET /admin/lessons ----------------------------------------------------

def test_admin_lessons_include_question_counts(admin, db_session):
    with_quiz = make_lesson(db_session)
    without_quiz = make_lesson(db_session, title="Corners")
    for prompt in ("A?", "B?"):
        admin.post(f"/lessons/{with_quiz.id}/questions", json=question_body(prompt))

    response = admin.get("/admin/lessons")

    assert response.status_code == 200
    counts = {lesson["id"]: lesson["question_count"] for lesson in response.json()}
    assert counts == {with_quiz.id: 2, without_quiz.id: 0}


# --- POST /lessons/{id}/questions/reorder ----------------------------------

def test_reorder_swaps_positions(admin, db_session):
    lesson = make_lesson(db_session)
    url = f"/lessons/{lesson.id}/questions"
    ids = [admin.post(url, json=question_body(p)).json()["id"] for p in "ABC"]

    response = admin.post(f"{url}/reorder", json={"question_ids": ids[::-1]})

    assert response.status_code == 200
    assert [(q["prompt"], q["position"]) for q in response.json()] == [
        ("C", 1), ("B", 2), ("A", 3)
    ]
    assert [q["prompt"] for q in admin.get(url).json()] == ["C", "B", "A"]


@pytest.mark.parametrize("pick", [
    lambda ids: ids[:1],                # missing a question
    lambda ids: ids + ids[:1],          # duplicate
    lambda ids: ids[:1] + [999],        # foreign id
])
def test_reorder_rejects_incomplete_or_foreign_ids(admin, db_session, pick):
    lesson = make_lesson(db_session)
    url = f"/lessons/{lesson.id}/questions"
    ids = [admin.post(url, json=question_body(p)).json()["id"] for p in "AB"]

    response = admin.post(f"{url}/reorder", json={"question_ids": pick(ids)})

    assert response.status_code == 422
    assert [q["prompt"] for q in admin.get(url).json()] == ["A", "B"]


def test_reorder_missing_lesson_is_404(admin):
    response = admin.post("/lessons/999/questions/reorder", json={"question_ids": [1]})

    assert response.status_code == 404
