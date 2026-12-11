"""Admin endpoints for authoring a lesson's quiz questions."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..auth import require_admin
from ..database import get_db
from ..models import AnswerOption, Lesson, Question
from ..schemas.Quiz import (
    QuestionAdmin,
    QuestionCreate,
    QuestionOrder,
    QuestionUpdate,
)

router = APIRouter(tags=["questions"])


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


@router.get(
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


@router.post(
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


@router.post(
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


@router.get("/questions/{question_id}", response_model=QuestionAdmin)
def get_question(
    question_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    return get_question_or_404(db, question_id)


@router.patch("/questions/{question_id}", response_model=QuestionAdmin)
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


@router.delete("/questions/{question_id}", status_code=204)
def delete_question(
    question_id: int,
    db: Session = Depends(get_db),
    _admin: str = Depends(require_admin)
):
    question = get_question_or_404(db, question_id)
    db.delete(question)
    db.commit()
