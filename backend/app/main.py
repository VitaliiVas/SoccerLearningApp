from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import AUTHORIZED_PARTIES
from .routers import health, lessons, questions, quizzes, users

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    # The frontend origins are the same set Clerk tokens are accepted from.
    allow_origins=sorted(AUTHORIZED_PARTIES),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health.router)
app.include_router(users.router)
app.include_router(lessons.router)
app.include_router(quizzes.router)
app.include_router(questions.router)
