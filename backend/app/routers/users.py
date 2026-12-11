from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import get_current_user, is_admin
from ..database import get_db
from ..models import Lesson, UserLessonProgress
from ..schemas.UserProgress import UserProgressResponse
from ..services.users import get_or_create_user

router = APIRouter(tags=["users"])


@router.get("/me")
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


@router.get(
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
