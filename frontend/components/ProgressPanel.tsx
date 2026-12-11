"use client";

import { SignInButton, SignUpButton, useAuth } from "@clerk/nextjs";
import PitchProgress from "@/components/PitchProgress";
import Scoreboard from "@/components/Scoreboard";
import {
  alertPanel,
  alertTitle,
  panel,
  primaryButton,
  retryButton,
  secondaryButton,
} from "@/components/ui/classes";
import type { UserProgress } from "@/types/progress";
import { cn } from "@/lib/utils";

interface ProgressPanelProps {
  progress: UserProgress | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Lessons completed among the lessons that currently exist. */
  completed: number;
  total: number;
}

/** The side of the home stage: scoreboard and pitch, or a sign-up invitation. */
export default function ProgressPanel({
  progress,
  loading,
  error,
  onRetry,
  completed,
  total,
}: ProgressPanelProps) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded || loading) {
    return (
      <div role="status" className={cn(panel, "flex min-h-64 flex-col gap-4 p-5")}>
        <span className="sr-only">Loading your progress…</span>
        <div aria-hidden="true" className="h-24 animate-pulse rounded-md bg-board" />
        <div aria-hidden="true" className="h-24 animate-pulse rounded-md bg-night/60" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <section aria-labelledby="track-heading" className={cn(panel, "flex flex-col p-6")}>
        <h2 id="track-heading" className="text-xl font-bold tracking-[-0.015em]">
          Keep score as you learn
        </h2>
        <p className="mt-2 text-[0.9375rem] leading-6 text-chalk-muted">
          Sign up to earn XP for every lesson you finish and watch your pitch fill up.
        </p>
        <PitchProgress completed={0} total={total} className="mt-5 h-20" />
        <div className="mt-6 flex flex-wrap gap-3">
          <SignUpButton>
            <button type="button" className={primaryButton}>
              Sign up
            </button>
          </SignUpButton>
          <SignInButton>
            <button type="button" className={secondaryButton}>
              Sign in
            </button>
          </SignInButton>
        </div>
      </section>
    );
  }

  if (error || !progress) {
    return (
      <div role="alert" className={alertPanel}>
        <p className={alertTitle}>Your progress couldn’t be loaded.</p>
        {error && <p className="mt-1 text-sm">{error}</p>}
        <button type="button" onClick={onRetry} className={retryButton}>
          Try again
        </button>
      </div>
    );
  }

  const remaining = Math.max(total - completed, 0);

  return (
    <section aria-labelledby="progress-heading" className="flex flex-col gap-4">
      <h2 id="progress-heading" className="sr-only">
        Your progress
      </h2>
      <Scoreboard totalXp={progress.total_xp} completed={completed} total={total} />
      <div className={cn(panel, "flex-1 bg-night/70 p-5")}>
        <p className="text-lg font-bold">
          {completed} of {total} {total === 1 ? "lesson" : "lessons"}
          <span className="ml-2 text-sm font-medium text-chalk-muted">
            {remaining === 0 ? "All done" : `${remaining} to go`}
          </span>
        </p>
        <PitchProgress completed={completed} total={total} className="mt-4 h-28" />
      </div>
    </section>
  );
}
