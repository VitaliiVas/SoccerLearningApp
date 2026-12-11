import { IconArrowRight, IconCircleCheckFilled } from "@tabler/icons-react";
import type { Lesson } from "@/types/lesson";
import { cn } from "@/lib/utils";

interface LessonCardProps {
  lesson: Lesson;
  completed?: boolean;
  upNext?: boolean;
}

/**
 * One lesson as a zone of the pitch. Completed lessons are marked with chalk
 * corner-flag arcs in turf green. Rendered inside a link by HoverEffect.
 */
export default function LessonCard({ lesson, completed = false, upNext = false }: LessonCardProps) {
  return (
    <article
      className={cn(
        "relative z-10 flex h-full flex-col rounded-md border bg-pitch p-5 transition-colors",
        completed ? "corner-arcs border-turf/40" : "border-line group-hover:border-chalk/25",
      )}
    >
      <h3 className="text-xl leading-tight font-bold tracking-[-0.015em] text-chalk">
        {lesson.title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-6 text-chalk-muted">
        {lesson.description || "No description yet."}
      </p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="font-score text-xl leading-none font-extrabold tracking-wide text-flood tabular-nums">
          {lesson.xp_reward} XP
        </span>
        {completed ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-turf">
            <IconCircleCheckFilled aria-hidden="true" size={18} />
            Completed
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-sm font-semibold transition-colors",
              upNext ? "text-flood" : "text-chalk-muted group-hover:text-chalk",
            )}
          >
            {upNext ? "Up next" : "Start"}
            <IconArrowRight
              aria-hidden="true"
              size={16}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        )}
      </div>
    </article>
  );
}
