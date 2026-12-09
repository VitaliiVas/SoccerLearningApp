from pydantic import BaseModel, ConfigDict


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
