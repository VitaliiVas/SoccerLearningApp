from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..auth import get_current_user
from ..database import get_db
from ..models import AnswerOption, Lesson, Question, QuizAttempt, UserLessonProgress
from ..schemas.Quiz import (
    QuizAnswer,
    QuizAttemptResponse,
    QuizResponse,
    QuizSubmitResponse,
)
from ..services.users import get_or_create_user

router = APIRouter(tags=["quizzes"])

QUIZ_PASS_PERCENT = 70


@router.get("/lessons/{lesson_id}/quiz", response_model=QuizResponse)
def get_lesson_quiz(lesson_id: int, db: Session = Depends(get_db)):
    if db.get(Lesson, lesson_id) is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    questions = db.execute(
        select(Question)
        .where(Question.lesson_id == lesson_id)
        .options(selectinload(Question.options))
        .order_by(Question.position)
    ).scalars().all()

    return {"lesson_id": lesson_id, "questions": questions}


@router.get(
    "/lessons/{lesson_id}/quiz/attempts",
    response_model=list[QuizAttemptResponse]
)
def get_my_quiz_attempts(
    lesson_id: int,
    clerk_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if db.get(Lesson, lesson_id) is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    user = get_or_create_user(db, clerk_id)

    return db.execute(
        select(QuizAttempt)
        .where(
            QuizAttempt.user_id == user.id,
            QuizAttempt.lesson_id == lesson_id
        )
        .order_by(QuizAttempt.created_at.desc(), QuizAttempt.id.desc())
    ).scalars().all()


def grade_quiz(
    questions: list[Question],
    answers: list[QuizAnswer]
) -> int:
    """Return the number of correct answers, or raise 422 if the submission
    doesn't answer every question exactly once with one of its own options."""
    options_by_question = {
        question.id: {option.id: option for option in question.options}
        for question in questions
    }

    answered: set[int] = set()
    score = 0
    for answer in answers:
        if answer.question_id not in options_by_question:
            raise HTTPException(
                status_code=422,
                detail=f"Question {answer.question_id} is not part of this quiz"
            )
        if answer.question_id in answered:
            raise HTTPException(
                status_code=422,
                detail=f"Question {answer.question_id} is answered more than once"
            )
        answered.add(answer.question_id)

        option: AnswerOption | None = (
            options_by_question[answer.question_id].get(answer.option_id)
        )
        if option is None:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Option {answer.option_id} does not belong to "
                    f"question {answer.question_id}"
                )
            )
        if option.is_correct:
            score += 1

    missing = sorted(set(options_by_question) - answered)
    if missing:
        raise HTTPException(
            status_code=422,
            detail=f"Missing answers for questions: {missing}"
        )

    return score


@router.post(
    "/lessons/{lesson_id}/quiz/submit",
    response_model=QuizSubmitResponse
)
def submit_lesson_quiz(
    lesson_id: int,
    answers: list[QuizAnswer],
    clerk_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    questions = db.execute(
        select(Question)
        .where(Question.lesson_id == lesson_id)
        .options(selectinload(Question.options))
    ).scalars().all()
    if not questions:
        raise HTTPException(status_code=404, detail="This lesson has no quiz")

    # Grade before touching the user row so a rejected submission writes nothing.
    score = grade_quiz(questions, answers)
    total = len(questions)
    # Integer comparison avoids float rounding at the threshold.
    passed = score * 100 >= total * QUIZ_PASS_PERCENT

    user = get_or_create_user(db, clerk_id)

    def new_attempt() -> QuizAttempt:
        attempt = QuizAttempt(
            user_id=user.id,
            lesson_id=lesson_id,
            score=score,
            total=total,
            passed=passed
        )
        db.add(attempt)
        return attempt

    attempt = new_attempt()
    already_completed = (
        db.get(UserLessonProgress, (user.id, lesson_id)) is not None
    )
    if passed and not already_completed:
        db.add(UserLessonProgress(user_id=user.id, lesson_id=lesson_id))

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # A concurrent request completed the lesson first; keep this attempt.
        if db.get(UserLessonProgress, (user.id, lesson_id)) is None:
            raise
        already_completed = True
        attempt = new_attempt()
        db.commit()

    db.refresh(attempt)

    return {
        "attempt_id": attempt.id,
        "lesson_id": lesson_id,
        "score": score,
        "total": total,
        "passed": passed,
        "pass_percent": QUIZ_PASS_PERCENT,
        "completed": passed or already_completed,
        "already_completed": already_completed,
        "xp_reward": lesson.xp_reward
    }
