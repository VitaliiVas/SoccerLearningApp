from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Limits mirror the column sizes in models.Question / models.AnswerOption.
PROMPT_MAX = 1024
OPTION_TEXT_MAX = 512


# Deliberately has no is_correct: this is what learners see while taking the quiz.
class AnswerOptionPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str


class QuestionPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prompt: str
    position: int
    options: list[AnswerOptionPublic]


class QuizResponse(BaseModel):
    lesson_id: int
    questions: list[QuestionPublic]


class QuizAnswer(BaseModel):
    question_id: int
    option_id: int


class QuizSubmitResponse(BaseModel):
    attempt_id: int
    lesson_id: int
    score: int
    total: int
    passed: bool
    pass_percent: int
    # As in LessonCompletionResponse: completed = the lesson is done (by this
    # attempt or an earlier one); already_completed = it was done before this one.
    completed: bool
    already_completed: bool
    xp_reward: int


class QuizAttemptResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    lesson_id: int
    score: int
    total: int
    passed: bool
    created_at: datetime


# --- admin: authoring questions -------------------------------------------

class AnswerOptionIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=OPTION_TEXT_MAX)
    is_correct: bool = False


def check_options(options: list[AnswerOptionIn]) -> list[AnswerOptionIn]:
    # A submission picks one option per question, so exactly one can be right.
    correct = sum(option.is_correct for option in options)
    if correct != 1:
        raise ValueError(f"exactly one option must be correct, got {correct}")
    return options


class QuestionCreate(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=PROMPT_MAX)
    # Omit to append after the lesson's last question.
    position: int | None = Field(None, ge=1)
    options: list[AnswerOptionIn] = Field(..., min_length=2)

    @field_validator("options")
    @classmethod
    def one_correct(cls, options):
        return check_options(options)


class QuestionUpdate(BaseModel):
    prompt: str | None = Field(None, min_length=1, max_length=PROMPT_MAX)
    position: int | None = Field(None, ge=1)
    # When given, replaces all of the question's options.
    options: list[AnswerOptionIn] | None = Field(None, min_length=2)

    @field_validator("prompt", "position", "options")
    @classmethod
    def not_null(cls, value):
        if value is None:
            raise ValueError("may be omitted but cannot be null")
        return value

    @field_validator("options")
    @classmethod
    def one_correct(cls, options):
        return check_options(options)


class QuestionOrder(BaseModel):
    # Every question id of the lesson, exactly once, in the new order.
    question_ids: list[int] = Field(..., min_length=1)


class AnswerOptionAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str
    is_correct: bool


class QuestionAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    lesson_id: int
    prompt: str
    position: int
    options: list[AnswerOptionAdmin]
