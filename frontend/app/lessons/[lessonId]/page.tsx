"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { IconArrowLeft, IconCircleCheckFilled } from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { StatefulButton } from "@/components/ui/stateful-button";
import { TracingBeam } from "@/components/ui/tracing-beam";
import {
  alertPanel,
  alertTitle,
  panel,
  primaryButton,
  retryButton,
  secondaryButton,
  statusPanel,
  textLink,
  xpChip,
} from "@/components/ui/classes";
import { API_URL, type Lesson } from "@/types/lesson";
import type { LessonCompletionResponse } from "@/types/completion";
import type { UserProgress } from "@/types/progress";
import { cn } from "@/lib/utils";

type GetToken = ReturnType<typeof useAuth>["getToken"];

function LessonCompletion({
  id,
  xpReward,
  getToken,
}: {
  id: number;
  xpReward: number;
  getToken: GetToken;
}) {
  const [completed, setCompleted] = useState(false);
  const [checkingProgress, setCheckingProgress] = useState(true);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const fetchProgress = async () => {
      setCheckingProgress(true);
      setProgressError(null);

      try {
        const token = await getToken();
        if (!token) {
          throw new Error("No session token available.");
        }

        const response = await fetch(`${API_URL}/me/progress`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            `Could not load your progress (HTTP ${response.status}).`,
          );
        }

        const data: UserProgress = await response.json();
        setCompleted(data.completed_lessons.includes(id));
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setProgressError(
          error instanceof Error
            ? error.message
            : "Something went wrong while checking your progress.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setCheckingProgress(false);
        }
      }
    };

    void fetchProgress();
    return () => controller.abort();
  }, [getToken, id, retryCount]);

  async function completeLesson(): Promise<boolean> {
    setCompletionError(null);

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("No session token available.");
      }

      const response = await fetch(`${API_URL}/lessons/${id}/complete`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error(
          `Could not complete lesson (HTTP ${response.status}).`,
        );
      }

      const data: LessonCompletionResponse = await response.json();
      if (!data.completed) {
        throw new Error("The lesson completion was not confirmed.");
      }

      return true;
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "Something went wrong while completing this lesson.",
      );
      return false;
    }
  }

  if (checkingProgress) {
    return (
      <p role="status" className="mt-6 text-chalk-muted">
        Checking your progress…
      </p>
    );
  }

  if (progressError) {
    return (
      <div role="alert" className={cn(alertPanel, "mt-6 p-5")}>
        <p className={alertTitle}>Could not check whether you completed this lesson.</p>
        <p className="mt-1 text-sm">{progressError}</p>
        <button
          type="button"
          onClick={() => setRetryCount((count) => count + 1)}
          className={retryButton}
        >
          Retry
        </button>
      </div>
    );
  }

  if (completed) {
    return (
      <div role="status" className="mt-6">
        <p className="flex items-center gap-2 text-lg font-bold text-turf">
          <IconCircleCheckFilled aria-hidden="true" size={24} />
          Completed
        </p>
        <p className="mt-1 text-chalk-muted">{xpReward} XP is on your scoreboard.</p>
        <Link href="/" className={cn(secondaryButton, "mt-5")}>
          Back to lessons
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6">
      {completionError && (
        <p role="alert" className="mb-4 rounded-md border border-foul/35 bg-foul/10 px-4 py-3 text-sm text-foul-soft">
          {completionError}
        </p>
      )}
      <StatefulButton
        onAction={completeLesson}
        onSuccess={() => setCompleted(true)}
        busyLabel="Completing…"
        successLabel="Completed"
      >
        Complete lesson
      </StatefulButton>
    </div>
  );
}

function LessonContent() {
  const { isLoaded, isSignedIn, getToken, userId } = useAuth();
  const { lessonId } = useParams<{ lessonId: string }>();
  const id = Number(lessonId);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const isValidId = Number.isInteger(id) && id > 0;

  useEffect(() => {
    if (!isValidId) {
      return;
    }

    const controller = new AbortController();

    const fetchLesson = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/lessons/${id}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? "This lesson could not be found."
              : `Could not load lesson (HTTP ${response.status}).`,
          );
        }

        const lessonData: Lesson = await response.json();
        setLesson(lessonData);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Something went wrong while loading this lesson.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchLesson();
    return () => controller.abort();
  }, [id, isValidId, retryCount]);

  return (
    <main className="flex-1 px-5 pt-6 pb-24 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className={textLink}>
          <IconArrowLeft aria-hidden="true" size={18} />
          All lessons
        </Link>

        {!isValidId && (
          <section role="alert" className={cn(panel, "mt-6 p-8")}>
            <h1 className="text-2xl font-bold">Invalid lesson</h1>
            <p className="mt-2 leading-7 text-chalk-muted">
              The lesson ID must be a positive integer.
            </p>
          </section>
        )}

        {isValidId && loading && (
          <p role="status" className={cn(statusPanel, "mt-6 p-8")}>
            Loading lesson…
          </p>
        )}

        {isValidId && error && (
          <section role="alert" className={cn(alertPanel, "mt-6 p-8")}>
            <h1 className="text-2xl font-bold text-foul">Lesson unavailable</h1>
            <p className="mt-2">{error}</p>
            <p className="mt-2 text-sm">
              Make sure the learning API is running, then try again.
            </p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className={retryButton}
            >
              Try again
            </button>
          </section>
        )}

        {isValidId && !loading && !error && lesson && (
          <article className="mt-6">
            <header className="turf-panel relative overflow-hidden rounded-lg border border-line px-6 py-9 sm:px-10 sm:py-12">
              {/* Chalk penalty box and arc along the top edge. */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 hidden justify-end pr-10 sm:flex">
                <div className="relative h-16 w-40 border-2 border-t-0 border-chalk/30">
                  <div className="absolute -bottom-[1.6rem] left-1/2 h-6 w-16 -translate-x-1/2 rounded-b-full border-2 border-t-0 border-chalk/30" />
                </div>
              </div>
              <h1 className="relative max-w-[32rem] text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl">
                {lesson.title}
              </h1>
              {lesson.description && (
                <p className="relative mt-4 max-w-[36rem] text-lg leading-8 text-[#c3d1c8]">
                  {lesson.description}
                </p>
              )}
              <p className="relative mt-6">
                <span className={xpChip}>{lesson.xp_reward} XP</span>
              </p>
            </header>

            <TracingBeam className="mt-10">
              <div className="max-w-[68ch] text-[1.0625rem] leading-8 whitespace-pre-wrap text-chalk/90">
                {lesson.content}
              </div>
            </TracingBeam>

            <section
              aria-labelledby="finish-heading"
              className={cn(panel, "mt-14 bg-night/70 p-6 sm:p-8")}
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="finish-heading" className="text-2xl font-extrabold tracking-[-0.02em]">
                  Finish this lesson
                </h2>
                <p className="font-score text-5xl leading-none font-black text-flood tabular-nums">
                  +{lesson.xp_reward}
                  <span className="ml-1.5 text-2xl text-chalk-muted">XP</span>
                </p>
              </div>
              {isLoaded && isSignedIn && (
                <LessonCompletion
                  key={`${userId}-${id}`}
                  id={id}
                  xpReward={lesson.xp_reward}
                  getToken={getToken}
                />
              )}
              {isLoaded && !isSignedIn && (
                <div className="mt-6">
                  <p className="mb-4 text-chalk-muted">
                    Sign in to complete this lesson and add its XP to your scoreboard.
                  </p>
                  <SignInButton>
                    <button type="button" className={cn(primaryButton, "px-6 py-3 text-base")}>
                      Sign in to complete this lesson
                    </button>
                  </SignInButton>
                </div>
              )}
            </section>
          </article>
        )}
      </div>
    </main>
  );
}

export default function LessonPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 px-5 pt-6 sm:px-8 sm:pt-8">
          <div role="status" className={cn(statusPanel, "mx-auto max-w-3xl p-8")}>
            Loading lesson…
          </div>
        </main>
      }
    >
      <LessonContent />
    </Suspense>
  );
}
