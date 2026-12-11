"use client";

import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowUp,
  IconCheck,
  IconExternalLink,
  IconPencil,
  IconPoint,
  IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import AdminGate from "@/components/admin/AdminGate";
import LessonForm from "@/components/admin/LessonForm";
import QuestionForm from "@/components/admin/QuestionForm";
import {
  cardClass,
  dangerButton,
  iconButton,
  secondaryButton,
} from "@/components/admin/styles";
import { alertPanel, alertTitle, retryButton, statusPanel, textLink } from "@/components/ui/classes";
import useAdminApi, { ApiError, errorMessage } from "@/hooks/useAdminApi";
import type { LessonInput, QuestionAdmin, QuestionInput } from "@/types/admin";
import type { Lesson } from "@/types/lesson";
import { cn } from "@/lib/utils";

function QuestionItem({
  question,
  index,
  count,
  busy,
  onSave,
  onDelete,
  onMove,
}: {
  question: QuestionAdmin;
  index: number;
  count: number;
  busy: boolean;
  onSave: (input: QuestionInput) => Promise<void>;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="bg-pitch-raised/40 p-5">
        <QuestionForm
          initial={{ prompt: question.prompt, options: question.options }}
          submitLabel="Save question"
          onSubmit={async (input) => {
            await onSave(input);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex gap-4 p-5">
      <span className="font-score mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-board text-lg font-extrabold text-chalk tabular-nums">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-chalk">{question.prompt}</p>
        <ul className="mt-2.5 space-y-1.5 text-sm">
          {question.options.map((option) => (
            <li
              key={option.id}
              className={cn(
                "flex items-start gap-2",
                option.is_correct ? "font-semibold text-turf" : "text-chalk-muted",
              )}
            >
              {option.is_correct ? (
                <IconCheck aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              ) : (
                <IconPoint aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
              )}
              <span>
                {option.text}
                {option.is_correct && <span className="sr-only"> (correct answer)</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-start">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={busy || index === 0}
            aria-label="Move question up"
            className={iconButton}
          >
            <IconArrowUp aria-hidden="true" size={16} />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={busy || index === count - 1}
            aria-label="Move question down"
            className={iconButton}
          >
            <IconArrowDown aria-hidden="true" size={16} />
          </button>
        </div>
        <button type="button" onClick={() => setEditing(true)} disabled={busy} className={cn(secondaryButton, "py-2")}>
          <IconPencil aria-hidden="true" size={16} />
          Edit
        </button>
        <button type="button" onClick={onDelete} disabled={busy} className={cn(dangerButton, "py-2")}>
          <IconTrash aria-hidden="true" size={16} />
          Delete
        </button>
      </div>
    </li>
  );
}

function LessonEditor({ id }: { id: number }) {
  const api = useAdminApi();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<QuestionAdmin[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [lessonSaved, setLessonSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [lessonData, questionData] = await Promise.all([
        api<Lesson>(`/lessons/${id}`),
        api<QuestionAdmin[]>(`/lessons/${id}/questions`),
      ]);
      setLesson(lessonData);
      setQuestions(questionData);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(errorMessage(error, "Could not load this lesson."));
      }
    }
  }, [api, id]);

  const reloadQuestions = useCallback(async () => {
    setQuestions(await api<QuestionAdmin[]>(`/lessons/${id}/questions`));
  }, [api, id]);

  useEffect(() => {
    // Fetching on mount; state updates happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function saveLesson(input: LessonInput) {
    setLessonSaved(false);
    const updated = await api<Lesson>(`/lessons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setLesson(updated);
    setLessonSaved(true);
  }

  async function addQuestion(input: QuestionInput) {
    setQuizError(null);
    await api<QuestionAdmin>(`/lessons/${id}/questions`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    await reloadQuestions();
  }

  async function saveQuestion(questionId: number, input: QuestionInput) {
    setQuizError(null);
    const updated = await api<QuestionAdmin>(`/questions/${questionId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setQuestions((current) =>
      current?.map((question) => (question.id === questionId ? updated : question)) ?? null,
    );
  }

  async function runQuizAction(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setQuizError(null);
    try {
      await action();
    } catch (error) {
      setQuizError(errorMessage(error, fallback));
      // Show what the server actually has after a failed change.
      await reloadQuestions().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  function deleteQuestion(question: QuestionAdmin) {
    if (!window.confirm(`Delete the question “${question.prompt}”?`)) return;
    void runQuizAction(async () => {
      await api<void>(`/questions/${question.id}`, { method: "DELETE" });
      await reloadQuestions();
    }, "Could not delete the question.");
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    if (!questions) return;
    const ids = questions.map((question) => question.id);
    const target = index + direction;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void runQuizAction(async () => {
      setQuestions(
        await api<QuestionAdmin[]>(`/lessons/${id}/questions/reorder`, {
          method: "POST",
          body: JSON.stringify({ question_ids: ids }),
        }),
      );
    }, "Could not reorder the questions.");
  }

  if (notFound) {
    return (
      <section role="alert" className={cn(cardClass, "mt-6")}>
        <h1 className="text-2xl font-bold">Lesson not found</h1>
        <p className="mt-2 text-chalk-muted">It may have been deleted.</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className={cn(alertPanel, "mt-6")}>
        <p className={alertTitle}>This lesson couldn’t be loaded.</p>
        <p className="mt-1 text-sm">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className={retryButton}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!lesson || !questions) {
    return (
      <p role="status" className={cn(statusPanel, "mt-6")}>
        Loading lesson…
      </p>
    );
  }

  return (
    <>
      <header className="mt-6 mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <h1 className="text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">
          <span className="sr-only">Edit lesson: </span>
          {lesson.title}
        </h1>
        <Link href={`/lessons/${lesson.id}`} className={cn(textLink, "text-sm")}>
          View as learner
          <IconExternalLink aria-hidden="true" size={16} />
        </Link>
      </header>

      <section aria-labelledby="details-heading" className={cn(cardClass, "mb-10")}>
        <h2 id="details-heading" className="mb-5 text-xl font-bold">
          Details
        </h2>
        {lessonSaved && (
          <p role="status" className="mb-5 flex items-center gap-1.5 text-sm font-semibold text-turf">
            <IconCheck aria-hidden="true" size={16} />
            Lesson saved.
          </p>
        )}
        <LessonForm
          key={lesson.id}
          initial={{
            title: lesson.title,
            description: lesson.description ?? "",
            content: lesson.content,
            xp_reward: lesson.xp_reward,
          }}
          submitLabel="Save lesson"
          onSubmit={saveLesson}
        />
      </section>

      <section aria-labelledby="quiz-heading" className="mb-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 id="quiz-heading" className="text-xl font-bold">
            Quiz
          </h2>
          <p className="text-sm text-chalk-muted">
            {questions.length === 0
              ? "No quiz — learners complete this lesson with one click."
              : "Learners must score 70% to complete this lesson."}
          </p>
        </div>

        {quizError && (
          <p role="alert" className={cn(alertPanel, "mb-4 px-5 py-4 text-sm")}>
            {quizError}
          </p>
        )}

        {questions.length > 0 && (
          <ol className="mb-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-pitch">
            {questions.map((question, index) => (
              <QuestionItem
                key={question.id}
                question={question}
                index={index}
                count={questions.length}
                busy={busy}
                onSave={(input) => saveQuestion(question.id, input)}
                onDelete={() => deleteQuestion(question)}
                onMove={(direction) => moveQuestion(index, direction)}
              />
            ))}
          </ol>
        )}

        <div className={cardClass}>
          <h3 className="mb-5 text-lg font-bold">Add a question</h3>
          <QuestionForm submitLabel="Add question" onSubmit={addQuestion} resetOnSuccess />
        </div>
      </section>
    </>
  );
}

function LessonEditorPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const id = Number(lessonId);
  const isValidId = Number.isInteger(id) && id > 0;

  return (
    <main className="flex-1 px-5 pt-6 pb-20 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin" className={textLink}>
          <IconArrowLeft aria-hidden="true" size={18} />
          All lessons
        </Link>
        {isValidId ? (
          <LessonEditor key={id} id={id} />
        ) : (
          <section role="alert" className={cn(cardClass, "mt-6")}>
            <h1 className="text-2xl font-bold">Invalid lesson</h1>
            <p className="mt-2 text-chalk-muted">The lesson ID must be a positive integer.</p>
          </section>
        )}
      </div>
    </main>
  );
}

export default function AdminLessonPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 px-5 pt-6 sm:px-8 sm:pt-8">
          <p role="status" className={cn(statusPanel, "mx-auto max-w-4xl")}>
            Loading…
          </p>
        </main>
      }
    >
      <AdminGate>
        <LessonEditorPage />
      </AdminGate>
    </Suspense>
  );
}
