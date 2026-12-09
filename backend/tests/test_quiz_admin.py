import pytest
from sqlalchemy import select

from app.auth import require_admin
from app.main import app
from app.models import AnswerOption, Lesson, Question, QuizAttempt

from tests.test_quiz import answers_for, make_lesson, make_quiz


@pytest.fixture
def admin(client):
    app.dependency_overrides[require_admin] = lambda: "admin"
    yield client
    app.dependency_overrides.pop(require_admin, None)


def question_body(prompt="Q?", correct_index=0, n=3, **extra):
    return {
        "prompt": prompt,
        "options": [
            {"text": f"opt {i}", "is_correct": i == correct_index}
            for i in range(n)
        ],
        **extra,
    }


def test_admin_endpoints_require_admin(client, db_session):
    lesson = make_lesson(db_session)

    assert client.get(f"/lessons/{lesson.id}/questions").status_code == 403
    assert client.post(
        f"/lessons/{lesson.id}/questions", json=question_body()
    ).status_code == 403
    assert client.get("/questions/1").status_code == 403
    assert client.patch("/questions/1", json={"prompt": "x"}).status_code == 403
    assert client.delete("/questions/1").status_code == 403


def test_create_appends_and_returns_answers(admin, db_session):
    lesson = make_lesson(db_session)
    url = f"/lessons/{lesson.id}/questions"

    first = admin.post(url, json=question_body("First?", correct_index=1))
    second = admin.post(url, json=question_body("Second?"))

    assert first.status_code == 201
    assert first.json()["position"] == 1
    assert second.json()["position"] == 2
    assert [o["is_correct"] for o in first.json()["options"]] == [False, True, False]

    listed = admin.get(url).json()
    assert [q["prompt"] for q in listed] == ["First?", "Second?"]

    # And learners now see it in the quiz, without answers.
    quiz = admin.get(f"/lessons/{lesson.id}/quiz").json()
    assert len(quiz["questions"]) == 2


@pytest.mark.parametrize("body", [
    question_body(correct_index=None),                       # no correct option
    {"prompt": "Q?", "options": [{"text": "a", "is_correct": True},
                                 {"text": "b", "is_correct": True}]},  # two correct
    question_body(n=1),                                      # one option only
    question_body(prompt=""),                                # empty prompt
    question_body(position=0),                               # bad position
])
def test_create_rejects_invalid(admin, db_session, body):
    lesson = make_lesson(db_session)

    response = admin.post(f"/lessons/{lesson.id}/questions", json=body)

    assert response.status_code == 422


def test_create_duplicate_position_is_409(admin, db_session):
    lesson = make_lesson(db_session)
    url = f"/lessons/{lesson.id}/questions"

    admin.post(url, json=question_body(position=1))
    response = admin.post(url, json=question_body(position=1))

    assert response.status_code == 409


def test_create_for_missing_lesson_is_404(admin):
    assert admin.post("/lessons/999/questions", json=question_body()).status_code == 404
    assert admin.get("/lessons/999/questions").status_code == 404


def test_update_prompt_position_and_replace_options(admin, db_session):
    lesson = make_lesson(db_session)
    created = admin.post(
        f"/lessons/{lesson.id}/questions", json=question_body()
    ).json()
    url = f"/questions/{created['id']}"

    response = admin.patch(url, json={
        "prompt": "New?",
        "position": 5,
        "options": [{"text": "yes", "is_correct": True}, {"text": "no"}],
    })

    assert response.status_code == 200
    body = response.json()
    assert (body["prompt"], body["position"]) == ("New?", 5)
    assert [(o["text"], o["is_correct"]) for o in body["options"]] == [
        ("yes", True), ("no", False)
    ]
    # Old options are gone, not orphaned.
    assert len(db_session.scalars(select(AnswerOption)).all()) == 2
    assert admin.get(url).json() == body


def test_update_rejects_null_and_bad_options(admin, db_session):
    lesson = make_lesson(db_session)
    created = admin.post(
        f"/lessons/{lesson.id}/questions", json=question_body()
    ).json()
    url = f"/questions/{created['id']}"

    assert admin.patch(url, json={"prompt": None}).status_code == 422
    assert admin.patch(url, json={"options": [
        {"text": "a"}, {"text": "b"}
    ]}).status_code == 422


def test_update_to_taken_position_is_409(admin, db_session):
    lesson = make_lesson(db_session)
    url = f"/lessons/{lesson.id}/questions"
    admin.post(url, json=question_body())
    second = admin.post(url, json=question_body()).json()

    response = admin.patch(f"/questions/{second['id']}", json={"position": 1})

    assert response.status_code == 409


def test_delete_question_removes_its_options(admin, db_session):
    lesson = make_lesson(db_session)
    created = admin.post(
        f"/lessons/{lesson.id}/questions", json=question_body()
    ).json()

    response = admin.delete(f"/questions/{created['id']}")

    assert response.status_code == 204
    assert admin.get(f"/questions/{created['id']}").status_code == 404
    assert db_session.scalars(select(AnswerOption)).all() == []


def test_missing_question_is_404(admin):
    assert admin.get("/questions/999").status_code == 404
    assert admin.patch("/questions/999", json={"prompt": "x"}).status_code == 404
    assert admin.delete("/questions/999").status_code == 404


def test_delete_lesson_with_quiz_and_attempts(admin, db_session):
    lesson, keys = make_quiz(db_session, 2)
    lesson_id = lesson.id
    admin.post(f"/lessons/{lesson_id}/quiz/submit", json=answers_for(keys, 2))

    response = admin.delete(f"/lessons/{lesson_id}")

    assert response.status_code == 204
    db_session.expire_all()
    assert db_session.scalars(select(Question)).all() == []
    assert db_session.scalars(select(AnswerOption)).all() == []
    assert db_session.scalars(select(QuizAttempt)).all() == []
    assert db_session.get(Lesson, lesson_id) is None


# --- learner: attempt history ---------------------------------------------

def test_my_attempts_newest_first(client, db_session):
    lesson, keys = make_quiz(db_session, 2)
    submit = f"/lessons/{lesson.id}/quiz/submit"
    client.post(submit, json=answers_for(keys, 0))
    client.post(submit, json=answers_for(keys, 2))

    response = client.get(f"/lessons/{lesson.id}/quiz/attempts")

    assert response.status_code == 200
    attempts = response.json()
    assert [(a["score"], a["passed"]) for a in attempts] == [(2, True), (0, False)]
    assert all(a["total"] == 2 for a in attempts)


def test_my_attempts_empty_and_missing_lesson(client, db_session):
    lesson = make_lesson(db_session)

    assert client.get(f"/lessons/{lesson.id}/quiz/attempts").json() == []
    assert client.get("/lessons/999/quiz/attempts").status_code == 404
