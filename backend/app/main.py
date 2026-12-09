import logging

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, delete, func, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from .auth import AUTHORIZED_PARTIES, get_current_user, is_admin, require_admin
from .database import get_db
from .models import AnswerOption, Lesson, Question, QuizAttempt, UserLessonProgress
from .services.users import get_or_create_user

from .schemas.Lesson import (
    LessonAdminSummary,
    LessonCreate,
    LessonResponse,
    LessonUpdate,
)
from .schemas.Quiz import (
    QuestionAdmin,
    QuestionCreate,
    QuestionOrder,
    QuestionUpdate,
    QuizAnswer,
    QuizAttemptResponse,
    QuizResponse,
    QuizSubmitResponse,
)
from .schemas.LessonCompletion import LessonCompletionResponse
from .schemas.UserProgress import UserProgressResponse

from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger(__name__)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    # The frontend origins are the same set Clerk tokens are accepted from.
    allow_origins=sorted(AUTHORIZED_PARTIES),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

@app.get("/me")
def get_me(
    clerk_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user = get_or_create_user(db, clerk_id)
    # Lets the frontend decide whether to show admin tools. It is only a hint:
    # every admin endpoint still checks require_admin itself.
    return {
        "id": user.id,
        "clerk_id": user.clerk_id,
        "is_admin": is_admin(clerk_id)
    }

@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.get("/ready")
def readiness_check(db: Session = Depends(get_db)):
    # Liveness (/health) only says the process is up; readiness also
    # requires the database to answer, so traffic isn't routed here early.
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("Readiness check failed: database unreachable")
        raise HTTPException(
            status_code=503,
            detail={"status": "unavailable", "database": "unreachable"},
        )
    return {"status": "ready", "database": "ok"}

@app.get("/lessons", response_model=list[LessonResponse])
def get_lessons(db: Session = Depends(get_db)):
    return db.execute(select(Lesson).order_by(Lesson.id)).scalars().all()

@app.get("/lessons/{lesson_id}", status_code=200, response_model=LessonResponse)
def get_lesson(lesson_id: int, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@app.get("/lessons/{lesson_id}/quiz", response_model=QuizResponse)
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


@app.get(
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


# --- admin: authoring questions -------------------------------------------

def get_question_or_404(db: Session, question_id: int) -> Question:
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


def commit_question(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This lesson already has a question at that position"
        )


@app.get(
    "/lessons/{lesson_id}/questions",
    response_model=list[QuestionAdmin]
)
def get_lesson_questions(
    lesson_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    if db.get(Lesson, lesson_id) is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    return db.execute(
        select(Question)
        .where(Question.lesson_id == lesson_id)
        .options(selectinload(Question.options))
        .order_by(Question.position)
    ).scalars().all()


@app.post(
    "/lessons/{lesson_id}/questions",
    status_code=201,
    response_model=QuestionAdmin
)
def create_question(
    lesson_id: int,
    question_in: QuestionCreate,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    if db.get(Lesson, lesson_id) is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    position = question_in.position
    if position is None:
        last = db.scalar(
            select(func.max(Question.position))
            .where(Question.lesson_id == lesson_id)
        )
        position = (last or 0) + 1

    question = Question(
        lesson_id=lesson_id,
        prompt=question_in.prompt,
        position=position,
        options=[
            AnswerOption(text=option.text, is_correct=option.is_correct)
            for option in question_in.options
        ]
    )
    db.add(question)
    commit_question(db)
    db.refresh(question)
    return question


@app.post(
    "/lessons/{lesson_id}/questions/reorder",
    response_model=list[QuestionAdmin]
)
def reorder_questions(
    lesson_id: int,
    order: QuestionOrder,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    if db.get(Lesson, lesson_id) is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    questions = db.execute(
        select(Question)
        .where(Question.lesson_id == lesson_id)
        .options(selectinload(Question.options))
    ).scalars().all()
    by_id = {question.id: question for question in questions}

    if (
        len(order.question_ids) != len(by_id)
        or set(order.question_ids) != set(by_id)
    ):
        raise HTTPException(
            status_code=422,
            detail="question_ids must list every question of this lesson exactly once"
        )

    # Positions are unique per lesson, so move everything to distinct
    # negative slots first; otherwise swapping two questions collides.
    for index, question_id in enumerate(order.question_ids):
        by_id[question_id].position = -(index + 1)
    db.flush()
    for index, question_id in enumerate(order.question_ids):
        by_id[question_id].position = index + 1

    commit_question(db)
    return [by_id[question_id] for question_id in order.question_ids]


@app.get("/questions/{question_id}", response_model=QuestionAdmin)
def get_question(
    question_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    return get_question_or_404(db, question_id)


@app.patch("/questions/{question_id}", response_model=QuestionAdmin)
def update_question(
    question_id: int,
    question_update: QuestionUpdate,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    question = get_question_or_404(db, question_id)
    changes = question_update.model_dump(exclude_unset=True)

    if "prompt" in changes:
        question.prompt = changes["prompt"]
    if "position" in changes:
        question.position = changes["position"]
    if "options" in changes:
        # Attempts store only scores, so replacing options loses no history.
        question.options = [
            AnswerOption(text=option.text, is_correct=option.is_correct)
            for option in question_update.options
        ]

    commit_question(db)
    db.refresh(question)
    return question


@app.delete("/questions/{question_id}", status_code=204)
def delete_question(
    question_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    question = get_question_or_404(db, question_id)
    db.delete(question)
    db.commit()


QUIZ_PASS_PERCENT = 70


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


@app.post(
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


def commit_lesson(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A lesson with this title already exists"
        )


@app.get("/admin/lessons", response_model=list[LessonAdminSummary])
def get_admin_lessons(
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    question_counts = (
        select(Question.lesson_id, func.count(Question.id).label("question_count"))
        .group_by(Question.lesson_id)
        .subquery()
    )
    rows = db.execute(
        select(
            Lesson,
            func.coalesce(question_counts.c.question_count, 0)
        )
        .outerjoin(question_counts, question_counts.c.lesson_id == Lesson.id)
        .order_by(Lesson.id)
    ).all()

    return [
        LessonAdminSummary(
            **LessonResponse.model_validate(lesson).model_dump(),
            question_count=count
        )
        for lesson, count in rows
    ]


@app.post("/lessons", status_code=201, response_model=LessonResponse)
def create_lesson(
    lesson: LessonCreate,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    new_lesson = Lesson(
        title=lesson.title,
        description=lesson.description,
        content=lesson.content,
        xp_reward=lesson.xp_reward
    )
    db.add(new_lesson)
    commit_lesson(db)
    db.refresh(new_lesson)
    return new_lesson


@app.patch("/lessons/{lesson_id}", status_code=200, response_model=LessonResponse)
def update_lesson(
    lesson_id: int,
    lesson_update: LessonUpdate,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    for field, value in lesson_update.model_dump(exclude_unset=True).items():
        setattr(lesson, field, value)

    commit_lesson(db)
    db.refresh(lesson)
    return lesson

@app.delete("/lessons/{lesson_id}", status_code=204)
def delete_lesson(
    lesson_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Lesson not found")

    # Progress rows reference the lesson, so remove them first.
    db.execute(
        delete(UserLessonProgress)
        .where(UserLessonProgress.lesson_id == lesson_id)
    )
    db.execute(
        delete(QuizAttempt)
        .where(QuizAttempt.lesson_id == lesson_id)
    )
    # The FKs also cascade in Postgres, but don't rely on the database for it.
    lesson_questions = select(Question.id).where(Question.lesson_id == lesson_id)
    db.execute(
        delete(AnswerOption)
        .where(AnswerOption.question_id.in_(lesson_questions))
    )
    db.execute(
        delete(Question)
        .where(Question.lesson_id == lesson_id)
    )
    db.delete(lesson)
    db.commit()

@app.post(
    "/lessons/{lesson_id}/complete",
    response_model=LessonCompletionResponse
)
def complete_lesson(
    lesson_id: int,
    clerk_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # 1. Verify the lesson exists
    lesson = db.get(Lesson, lesson_id)

    if lesson is None:
        raise HTTPException(
            status_code=404,
            detail="Lesson not found"
        )

    # 2. Retrieve the internal PostgreSQL user
    user = get_or_create_user(db, clerk_id)

    # 3. Check whether the lesson is already completed
    progress = db.get(
        UserLessonProgress,
        (user.id, lesson_id)
    )

    if progress is not None:
        return {
            "lesson_id": lesson_id,
            "completed": True,
            "xp_reward": lesson.xp_reward,
            "already_completed": True
        }

    # 4. A lesson with a quiz only counts once the quiz has been passed
    has_quiz = db.scalar(
        select(Question.id).where(Question.lesson_id == lesson_id).limit(1)
    ) is not None

    if has_quiz:
        passed_quiz = db.scalar(
            select(QuizAttempt.id)
            .where(
                QuizAttempt.user_id == user.id,
                QuizAttempt.lesson_id == lesson_id,
                QuizAttempt.passed.is_(True)
            )
            .limit(1)
        ) is not None

        if not passed_quiz:
            raise HTTPException(
                status_code=409,
                detail="Pass this lesson's quiz to complete it"
            )

    # 5. Create the completion record
    new_progress = UserLessonProgress(
        user_id=user.id,
        lesson_id=lesson_id
    )

    db.add(new_progress)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()

        # Check whether a concurrent request created the completion
        existing_progress = db.get(
            UserLessonProgress,
            (user.id, lesson_id)
        )

        if existing_progress is None:
            # Unexpected integrity error — don't hide it
            raise

        return {
            "lesson_id": lesson_id,
            "completed": True,
            "xp_reward": lesson.xp_reward,
            "already_completed": True
        }

    # 6. New completion was saved successfully
    return {
        "lesson_id": lesson_id,
        "completed": True,
        "xp_reward": lesson.xp_reward,
        "already_completed": False
    }




@app.get(
    "/me/progress",
    response_model=UserProgressResponse
)
def get_my_progress(
    clerk_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user = get_or_create_user(db, clerk_id)

    completed_lessons = db.execute(
        select(Lesson.id, Lesson.xp_reward)
        .join(
            UserLessonProgress,
            UserLessonProgress.lesson_id == Lesson.id
        )
        .where(UserLessonProgress.user_id == user.id)
    ).all()

    completed_lesson_ids = [lesson.id for lesson in completed_lessons]
    total_xp = sum(lesson.xp_reward for lesson in completed_lessons)

    return {
        "completed_lessons": completed_lesson_ids,
        "total_completed": len(completed_lesson_ids),
        "total_xp": total_xp
    }
