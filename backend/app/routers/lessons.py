from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_admin
from ..database import get_db
from ..models import AnswerOption, Lesson, Question, QuizAttempt, UserLessonProgress
from ..schemas.Lesson import (
    LessonAdminSummary,
    LessonCreate,
    LessonResponse,
    LessonUpdate,
)
from ..schemas.LessonCompletion import LessonCompletionResponse
from ..services.users import get_or_create_user

router = APIRouter(tags=["lessons"])


@router.get("/lessons", response_model=list[LessonResponse])
def get_lessons(db: Session = Depends(get_db)):
    return db.execute(select(Lesson).order_by(Lesson.id)).scalars().all()


@router.get("/lessons/{lesson_id}", status_code=200, response_model=LessonResponse)
def get_lesson(lesson_id: int, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@router.post(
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


# --- admin: authoring lessons ---------------------------------------------

def commit_lesson(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A lesson with this title already exists"
        )


@router.get("/admin/lessons", response_model=list[LessonAdminSummary])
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


@router.post("/lessons", status_code=201, response_model=LessonResponse)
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


@router.patch("/lessons/{lesson_id}", status_code=200, response_model=LessonResponse)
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


@router.delete("/lessons/{lesson_id}", status_code=204)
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
