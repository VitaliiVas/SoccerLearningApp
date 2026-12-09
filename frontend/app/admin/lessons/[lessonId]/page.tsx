"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import AdminGate from "@/components/admin/AdminGate";
import LessonForm from "@/components/admin/LessonForm";
import QuestionForm from "@/components/admin/QuestionForm";
import {
  cardClass,
  dangerButton,
  secondaryButton,
} from "@/components/admin/styles";
import useAdminApi, { ApiError, errorMessage } from "@/hooks/useAdminApi";
import type { LessonInput, QuestionAdmin, QuestionInput } from "@/types/admin";
import type { Lesson } from "@/types/lesson";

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
      <li className="p-5">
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
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900">{question.prompt}</p>
        <ul className="mt-2 space-y-1 text-sm">
          {question.options.map((option) => (
            <li
              key={option.id}
              className={option.is_correct ? "font-semibold text-emerald-800" : "text-slate-600"}
            >
              {option.is_correct ? "✓ " : "· "}
              {option.text}
              {option.is_correct && <span className="sr-only"> (correct answer)</span>}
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
            className="rounded-lg border border-slate-300 px-2 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={busy || index === count - 1}
            aria-label="Move question down"
            className="rounded-lg border border-slate-300 px-2 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
          >
            ↓
          </button>
        </div>
        <button type="button" onClick={() => setEditing(true)} disabled={busy} className={secondaryButton}>
          Edit
        </button>
        <button type="button" onClick={onDelete} disabled={busy} className={dangerButton}>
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
      <section role="alert" className={`${cardClass} mt-8`}>
        <h1 className="text-2xl font-bold">Lesson not found</h1>
        <p className="mt-2 text-slate-600">It may have been deleted.</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
        <p className="font-semibold">This lesson couldn’t be loaded.</p>
        <p className="mt-1 text-sm">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-900"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!lesson || !questions) {
    return (
      <p role="status" className="mt-8 rounded-xl bg-white p-6 text-slate-600 shadow-sm">
        Loading lesson…
      </p>
    );
  }

  return (
    <>
      <header className="mb-8 mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-emerald-700">
            Edit lesson
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{lesson.title}</h1>
        </div>
        <Link
          href={`/lessons/${lesson.id}`}
          className="text-sm font-semibold text-emerald-800 hover:text-emerald-950"
        >
          View as learner →
        </Link>
      </header>

      <section aria-labelledby="details-heading" className={`${cardClass} mb-8`}>
        <h2 id="details-heading" className="mb-4 text-xl font-bold">
          Details
        </h2>
        {lessonSaved && (
          <p role="status" className="mb-4 text-sm font-semibold text-emerald-800">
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
          <p className="text-sm text-slate-600">
            {questions.length === 0
              ? "No quiz — learners complete this lesson with one click."
              : "Learners must score 70% to complete this lesson."}
          </p>
        </div>

        {quizError && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {quizError}
          </p>
        )}

        {questions.length > 0 && (
          <ol className="mb-6 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
          <h3 className="mb-4 font-bold">Add a question</h3>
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
    <main className="flex-1 bg-[#f5f7f2] px-5 py-12 text-slate-900 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-lg font-semibold text-emerald-800 hover:text-emerald-950"
        >
          <span aria-hidden="true">←</span> All lessons
        </Link>
        {isValidId ? (
          <LessonEditor key={id} id={id} />
        ) : (
          <section role="alert" className={`${cardClass} mt-8`}>
            <h1 className="text-2xl font-bold">Invalid lesson</h1>
            <p className="mt-2 text-slate-600">The lesson ID must be a positive integer.</p>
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
        <main className="flex-1 bg-[#f5f7f2] px-5 py-12 sm:px-8 sm:py-16">
          <p role="status" className="mx-auto max-w-4xl rounded-xl bg-white p-6 text-slate-600 shadow-sm">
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
