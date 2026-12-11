"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import LessonCard from "@/components/LessonCard";
import NextLessonHero, { AllCompleteHero, HeroStage } from "@/components/NextLessonHero";
import ProgressPanel from "@/components/ProgressPanel";
import { HoverEffect } from "@/components/ui/card-hover-effect";
import { alertTitle, retryButton } from "@/components/ui/classes";
import useUserProgress from "@/hooks/useUserProgress";
import { API_URL, type Lesson } from "@/types/lesson";

export default function HomePage() {
  const { isSignedIn } = useAuth();
  const {
    progress,
    loading: progressLoading,
    error: progressError,
    refetch,
  } = useUserProgress();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const fetchLessons = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/lessons`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Could not load lessons (HTTP ${response.status}).`);
        }

        const data: Lesson[] = await response.json();
        setLessons(data);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Something went wrong while loading lessons.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchLessons();
    return () => controller.abort();
  }, [retryCount]);

  const completedIds = new Set(progress?.completed_lessons ?? []);
  const completedCount = lessons.filter((lesson) => completedIds.has(lesson.id)).length;
  const nextIndex = lessons.findIndex((lesson) => !completedIds.has(lesson.id));
  const nextLesson = nextIndex >= 0 ? lessons[nextIndex] : null;

  let nextLabel: string | null = null;
  if (!isSignedIn) {
    nextLabel = "Start here";
  } else if (progress) {
    nextLabel = completedCount === 0 ? "Your first lesson" : "Your next lesson";
  }

  let hero;
  if (loading || progressLoading) {
    hero = (
      <HeroStage>
        <p role="status" className="text-lg text-chalk-muted">
          Loading lessons…
        </p>
        <div aria-hidden="true" className="mt-6 space-y-3">
          <div className="h-12 w-4/5 animate-pulse rounded-md bg-chalk/10" />
          <div className="h-5 w-3/5 animate-pulse rounded bg-chalk/[0.07]" />
        </div>
      </HeroStage>
    );
  } else if (error) {
    hero = (
      <HeroStage>
        <div role="alert" className="text-foul-soft">
          <h1 className={`${alertTitle} text-3xl tracking-[-0.02em]`}>Lessons couldn’t be loaded.</h1>
          <p className="mt-3">{error}</p>
          <p className="mt-1 text-sm">Make sure the learning API is running, then try again.</p>
          <button type="button" onClick={() => setRetryCount((count) => count + 1)} className={retryButton}>
            Try again
          </button>
        </div>
      </HeroStage>
    );
  } else if (lessons.length === 0) {
    hero = (
      <HeroStage>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">No lessons yet.</h1>
        <p className="mt-4 text-lg text-chalk-muted">
          No lessons are available yet. Check back soon.
        </p>
      </HeroStage>
    );
  } else if (nextLesson) {
    hero = (
      <NextLessonHero
        lesson={nextLesson}
        position={nextIndex + 1}
        total={lessons.length}
        label={nextLabel}
      />
    );
  } else {
    hero = <AllCompleteHero totalXp={progress?.total_xp ?? null} />;
  }

  const showList = !loading && !error && lessons.length > 0;

  return (
    <main className="flex-1 pb-20">
      <div className="mx-auto max-w-[75rem] px-5 pt-6 sm:px-8 sm:pt-8">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23.75rem] lg:gap-6">
          {hero}
          <ProgressPanel
            progress={progress}
            loading={progressLoading}
            error={progressError}
            onRetry={refetch}
            completed={completedCount}
            total={lessons.length}
          />
        </div>

        {showList && (
          <section id="lessons" aria-labelledby="lessons-heading" className="mt-14 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div>
                <h2 id="lessons-heading" className="text-[1.75rem] font-extrabold tracking-[-0.02em]">
                  All lessons
                </h2>
                <p className="mt-1.5 text-chalk-muted">
                  Build your soccer knowledge one lesson at a time. Pick a lesson and get started.
                </p>
              </div>
              <p className="text-sm text-chalk-muted">
                {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}
                {progress && ` · ${completedCount} completed`}
              </p>
            </div>
            <HoverEffect
              className="mt-5"
              items={lessons}
              getKey={(lesson) => lesson.id}
              getHref={(lesson) => `/lessons/${lesson.id}`}
              renderItem={(lesson) => (
                <LessonCard
                  lesson={lesson}
                  completed={completedIds.has(lesson.id)}
                  upNext={lesson.id === nextLesson?.id}
                />
              )}
            />
          </section>
        )}
      </div>
    </main>
  );
}
