"use client";

import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminGate from "@/components/admin/AdminGate";
import LessonForm from "@/components/admin/LessonForm";
import { cardClass, dangerButton, primaryButton, secondaryButton } from "@/components/admin/styles";
import { alertPanel, alertTitle, retryButton, statusPanel } from "@/components/ui/classes";
import useAdminApi, { errorMessage } from "@/hooks/useAdminApi";
import type { LessonAdminSummary, LessonInput } from "@/types/admin";
import type { Lesson } from "@/types/lesson";
import { cn } from "@/lib/utils";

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
    <main className="flex-1 px-5 pt-8 pb-20 sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">
              Lessons &amp; quizzes
            </h1>
            {lessons !== null && (
              <p className="mt-2 text-chalk-muted">
                {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"} ·{" "}
                {lessons.filter((lesson) => lesson.question_count === 0).length} without a quiz
              </p>
            )}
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
              <IconPlus aria-hidden="true" size={18} />
              New lesson
            </button>
          )}
        </header>

        {notice && (
          <p role="status" className="mb-6 rounded-lg border border-turf/40 bg-turf/10 px-5 py-4 text-chalk">
            {notice}
          </p>
        )}
        {actionError && (
          <p role="alert" className={cn(alertPanel, "mb-6 px-5 py-4")}>
            {actionError}
          </p>
        )}

        {creating && (
          <section aria-labelledby="new-lesson-heading" className={cn(cardClass, "mb-8")}>
            <h2 id="new-lesson-heading" className="mb-5 text-xl font-bold">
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
          <div role="alert" className={alertPanel}>
            <p className={alertTitle}>Lessons couldn’t be loaded.</p>
            <p className="mt-1 text-sm">{loadError}</p>
            <button type="button" onClick={() => void load()} className={retryButton}>
              Try again
            </button>
          </div>
        )}

        {!loadError && lessons === null && (
          <p role="status" className={statusPanel}>
            Loading lessons…
          </p>
        )}

        {lessons !== null && lessons.length === 0 && (
          <p className={statusPanel}>No lessons yet. Create the first one.</p>
        )}

        {lessons !== null && lessons.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-pitch">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors hover:bg-pitch-raised/60">
                <div className="min-w-0 flex-1 basis-64">
                  <Link
                    href={`/admin/lessons/${lesson.id}`}
                    className="rounded font-bold text-chalk transition-colors hover:text-flood"
                  >
                    {lesson.title}
                  </Link>
                  <p className="mt-1 truncate text-sm text-chalk-muted">
                    {lesson.description || "No description"}
                  </p>
                </div>
                <span className="font-score w-16 text-right text-xl font-extrabold tracking-wide text-flood tabular-nums">
                  {lesson.xp_reward} XP
                </span>
                <span
                  className={cn(
                    "w-28 rounded-full border px-3 py-1 text-center text-xs font-semibold",
                    lesson.question_count > 0
                      ? "border-turf/40 text-turf"
                      : "border-amber/45 text-amber",
                  )}
                >
                  {lesson.question_count === 0
                    ? "No quiz"
                    : `${lesson.question_count} ${lesson.question_count === 1 ? "question" : "questions"}`}
                </span>
                <div className="flex gap-2">
                  <Link href={`/admin/lessons/${lesson.id}`} className={cn(secondaryButton, "py-2")}>
                    <IconPencil aria-hidden="true" size={16} />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => void deleteLesson(lesson)}
                    disabled={deletingId === lesson.id}
                    className={cn(dangerButton, "py-2")}
                  >
                    <IconTrash aria-hidden="true" size={16} />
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
