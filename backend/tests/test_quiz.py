from app.models import AnswerOption, Lesson, Question


def make_lesson(db, title="Offside rule"):
    lesson = Lesson(title=title, description="d", content="c", xp_reward=10)
    db.add(lesson)
    db.commit()
    return lesson


def test_quiz_returns_questions_in_order_without_answers(client, db_session):
    lesson = make_lesson(db_session)
    db_session.add_all([
        Question(lesson_id=lesson.id, prompt="Second?", position=2, options=[
            AnswerOption(text="Yes", is_correct=True),
            AnswerOption(text="No", is_correct=False),
        ]),
        Question(lesson_id=lesson.id, prompt="First?", position=1, options=[
            AnswerOption(text="A", is_correct=False),
            AnswerOption(text="B", is_correct=True),
        ]),
    ])
    db_session.commit()

    response = client.get(f"/lessons/{lesson.id}/quiz")

    assert response.status_code == 200
    body = response.json()
    assert body["lesson_id"] == lesson.id
    assert [q["prompt"] for q in body["questions"]] == ["First?", "Second?"]
    assert [o["text"] for o in body["questions"][0]["options"]] == ["A", "B"]
    for question in body["questions"]:
        for option in question["options"]:
            assert "is_correct" not in option


def test_quiz_for_lesson_without_questions_is_empty(client, db_session):
    lesson = make_lesson(db_session)

    response = client.get(f"/lessons/{lesson.id}/quiz")

    assert response.status_code == 200
    assert response.json() == {"lesson_id": lesson.id, "questions": []}


def test_quiz_for_missing_lesson_is_404(client):
    response = client.get("/lessons/999/quiz")

    assert response.status_code == 404


# --- submit ---------------------------------------------------------------

from sqlalchemy import select  # noqa: E402

from app.models import QuizAttempt, UserLessonProgress  # noqa: E402


def make_quiz(db, num_questions):
    """Lesson with `num_questions` questions; returns (lesson, [(q_id, right_id, wrong_id)])."""
    lesson = make_lesson(db)
    keys = []
    for position in range(1, num_questions + 1):
        right = AnswerOption(text="right", is_correct=True)
        wrong = AnswerOption(text="wrong", is_correct=False)
        question = Question(
            lesson_id=lesson.id, prompt=f"Q{position}?", position=position,
            options=[right, wrong],
        )
        db.add(question)
        db.commit()
        keys.append((question.id, right.id, wrong.id))
    return lesson, keys


def answers_for(keys, num_correct):
    return [
        {"question_id": q, "option_id": right if i < num_correct else wrong}
        for i, (q, right, wrong) in enumerate(keys)
    ]


def test_submit_pass_records_attempt_and_progress(client, db_session):
    lesson, keys = make_quiz(db_session, 10)

    response = client.post(
        f"/lessons/{lesson.id}/quiz/submit", json=answers_for(keys, 7)
    )

    assert response.status_code == 200
    body = response.json()
    assert body["score"] == 7
    assert body["total"] == 10
    assert body["passed"] is True
    assert body["completed"] is True
    assert body["already_completed"] is False
    assert body["xp_reward"] == 10

    attempt = db_session.get(QuizAttempt, body["attempt_id"])
    assert (attempt.score, attempt.total, attempt.passed) == (7, 10, True)
    assert db_session.scalars(select(UserLessonProgress)).all() != []


def test_submit_fail_records_attempt_only(client, db_session):
    lesson, keys = make_quiz(db_session, 10)

    response = client.post(
        f"/lessons/{lesson.id}/quiz/submit", json=answers_for(keys, 6)
    )

    assert response.status_code == 200
    body = response.json()
    assert (body["score"], body["passed"], body["completed"]) == (6, False, False)
    assert len(db_session.scalars(select(QuizAttempt)).all()) == 1
    assert db_session.scalars(select(UserLessonProgress)).all() == []


def test_submit_threshold_is_inclusive_with_awkward_totals(client, db_session):
    # 7/10 passes (above); with 3 questions, 2/3 = 66.7% fails and 3/3 passes.
    lesson, keys = make_quiz(db_session, 3)

    fail = client.post(f"/lessons/{lesson.id}/quiz/submit", json=answers_for(keys, 2))
    ok = client.post(f"/lessons/{lesson.id}/quiz/submit", json=answers_for(keys, 3))

    assert fail.json()["passed"] is False
    assert ok.json()["passed"] is True


def test_submit_again_after_passing_is_already_completed(client, db_session):
    lesson, keys = make_quiz(db_session, 2)
    url = f"/lessons/{lesson.id}/quiz/submit"

    client.post(url, json=answers_for(keys, 2))
    second = client.post(url, json=answers_for(keys, 2))
    failed_later = client.post(url, json=answers_for(keys, 0))

    assert second.status_code == 200
    assert second.json()["already_completed"] is True
    assert failed_later.json()["completed"] is True
    assert len(db_session.scalars(select(QuizAttempt)).all()) == 3
    assert len(db_session.scalars(select(UserLessonProgress)).all()) == 1


def test_submit_rejects_option_from_another_question(client, db_session):
    lesson, keys = make_quiz(db_session, 2)
    (q1, _, _), (q2, right2, _) = keys
    body = answers_for(keys, 2)
    body[0] = {"question_id": q1, "option_id": right2}

    response = client.post(f"/lessons/{lesson.id}/quiz/submit", json=body)

    assert response.status_code == 422
    assert db_session.scalars(select(QuizAttempt)).all() == []


def test_submit_rejects_missing_answer(client, db_session):
    lesson, keys = make_quiz(db_session, 3)

    response = client.post(
        f"/lessons/{lesson.id}/quiz/submit", json=answers_for(keys, 3)[:2]
    )

    assert response.status_code == 422
    assert db_session.scalars(select(QuizAttempt)).all() == []


def test_submit_rejects_repeated_answer(client, db_session):
    lesson, keys = make_quiz(db_session, 2)
    body = answers_for(keys, 2)
    body.append(body[0])

    response = client.post(f"/lessons/{lesson.id}/quiz/submit", json=body)

    assert response.status_code == 422


def test_submit_rejects_question_from_another_lesson(client, db_session):
    lesson, keys = make_quiz(db_session, 1)
    other = make_lesson(db_session, title="Other")
    foreign = Question(lesson_id=other.id, prompt="?", position=1,
                       options=[AnswerOption(text="x", is_correct=True)])
    db_session.add(foreign)
    db_session.commit()
    body = answers_for(keys, 1) + [
        {"question_id": foreign.id, "option_id": foreign.options[0].id}
    ]

    response = client.post(f"/lessons/{lesson.id}/quiz/submit", json=body)

    assert response.status_code == 422


def test_submit_missing_lesson_or_empty_quiz_is_404(client, db_session):
    lesson = make_lesson(db_session)

    assert client.post("/lessons/999/quiz/submit", json=[]).status_code == 404
    assert client.post(f"/lessons/{lesson.id}/quiz/submit", json=[]).status_code == 404


# --- /complete with a quiz ------------------------------------------------

def test_complete_refused_until_quiz_passed(client, db_session):
    lesson, keys = make_quiz(db_session, 2)
    complete_url = f"/lessons/{lesson.id}/complete"
    submit_url = f"/lessons/{lesson.id}/quiz/submit"

    before = client.post(complete_url)
    client.post(submit_url, json=answers_for(keys, 0))
    after_fail = client.post(complete_url)

    assert before.status_code == 409
    assert after_fail.status_code == 409
    assert db_session.scalars(select(UserLessonProgress)).all() == []

    client.post(submit_url, json=answers_for(keys, 2))
    after_pass = client.post(complete_url)

    assert after_pass.status_code == 200
    assert after_pass.json()["already_completed"] is True


def test_complete_without_quiz_still_works(client, db_session):
    lesson = make_lesson(db_session)

    response = client.post(f"/lessons/{lesson.id}/complete")

    assert response.status_code == 200
    assert response.json()["already_completed"] is False
