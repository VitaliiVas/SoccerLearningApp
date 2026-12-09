"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminGate from "@/components/admin/AdminGate";
import LessonForm from "@/components/admin/LessonForm";
import { cardClass, dangerButton, primaryButton } from "@/components/admin/styles";
import useAdminApi, { errorMessage } from "@/hooks/useAdminApi";
import type { LessonAdminSummary, LessonInput } from "@/types/admin";
import type { Lesson } from "@/types/lesson";

function AdminDashboard() {
  const api = useAdminApi();
  const [lessons, setLessons] = useState<LessonAdminSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setLessons(await api<LessonAdminSummary[]>("/admin/lessons"));
    } catch (error) {
      setLoadError(errorMessage(error, "Could not load lessons."));
    }
  }, [api]);

  useEffect(() => {
    // Fetching on mount; state updates happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function createLesson(input: LessonInput) {
    const lesson = await api<Lesson>("/lessons", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setCreating(false);
    setNotice(`Created “${lesson.title}”. Open it to add a quiz.`);
    await load();
  }

  async function deleteLesson(lesson: LessonAdminSummary) {
    const confirmed = window.confirm(
      `Delete “${lesson.title}”?\n\nThis also deletes its quiz, every learner’s quiz attempts and their completion of this lesson. This can’t be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(lesson.id);
    setActionError(null);
    setNotice(null);
    try {
      await api<void>(`/lessons/${lesson.id}`, { method: "DELETE" });
      setNotice(`Deleted “${lesson.title}”.`);
      await load();
    } catch (error) {
      setActionError(errorMessage(error, "Could not delete the lesson."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="flex-1 bg-[#f5f7f2] px-5 py-12 text-slate-900 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-emerald-700">
              Admin
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Lessons &amp; quizzes
            </h1>
          </div>
          {!creating && (
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setNotice(null);
              }}
              className={primaryButton}
            >
              + New lesson
            </button>
          )}
        </header>

        {notice && (
          <p role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            {notice}
          </p>
        )}
        {actionError && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {actionError}
          </p>
        )}

        {creating && (
          <section aria-labelledby="new-lesson-heading" className={`${cardClass} mb-8`}>
            <h2 id="new-lesson-heading" className="mb-4 text-xl font-bold">
              New lesson
            </h2>
            <LessonForm
              submitLabel="Create lesson"
              onSubmit={createLesson}
              onCancel={() => setCreating(false)}
            />
          </section>
        )}

        {loadError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
            <p className="font-semibold">Lessons couldn’t be loaded.</p>
            <p className="mt-1 text-sm">{loadError}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-900"
            >
              Try again
            </button>
          </div>
        )}

        {!loadError && lessons === null && (
          <p role="status" className="rounded-xl bg-white p-6 text-slate-600 shadow-sm">
            Loading lessons…
          </p>
        )}

        {lessons !== null && lessons.length === 0 && (
          <p className="rounded-xl bg-white p-6 text-slate-600 shadow-sm">
            No lessons yet. Create the first one.
          </p>
        )}

        {lessons !== null && lessons.length > 0 && (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/lessons/${lesson.id}`}
                    className="font-bold text-slate-900 hover:text-emerald-800"
                  >
                    {lesson.title}
                  </Link>
                  <p className="mt-1 truncate text-sm text-slate-600">
                    {lesson.description || "No description"}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {lesson.xp_reward} XP
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    lesson.question_count > 0
                      ? "bg-sky-50 text-sky-800"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {lesson.question_count === 0
                    ? "No quiz"
                    : `${lesson.question_count} ${lesson.question_count === 1 ? "question" : "questions"}`}
                </span>
                <div className="flex gap-2">
                  <Link
                    href={`/admin/lessons/${lesson.id}`}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => void deleteLesson(lesson)}
                    disabled={deletingId === lesson.id}
                    className={dangerButton}
                  >
                    {deletingId === lesson.id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <AdminDashboard />
    </AdminGate>
  );
}
