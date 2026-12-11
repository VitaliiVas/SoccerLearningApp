import { cn } from "@/lib/utils";

interface PitchProgressProps {
  completed: number;
  total: number;
  className?: string;
}

/**
 * Progress drawn as a chalk-lined pitch that fills with turf from one goal
 * towards the other as lessons are completed.
 */
export default function PitchProgress({ completed, total, className }: PitchProgressProps) {
  const ratio = total > 0 ? Math.min(completed / total, 1) : 0;
  const percent = Math.round(ratio * 100);

  return (
    <div
      role="progressbar"
      aria-label="Lessons completed"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={completed}
      aria-valuetext={`${completed} of ${total} lessons completed`}
      className={cn(
        "relative h-24 overflow-hidden rounded border-2 border-chalk/50 bg-night/50",
        className,
      )}
    >
      <div
        className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(90deg,var(--color-turf-deep)_0_22px,var(--color-turf)_22px_44px)] transition-[width] duration-700 ease-out"
        style={{
          width: `${percent}%`,
          boxShadow: percent > 0 && percent < 100 ? "inset -2px 0 0 var(--color-flood)" : undefined,
        }}
      />
      {/* Chalk markings: halfway line, centre circle and spot, both penalty boxes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-y-0 left-1/2 border-l-2 border-chalk/50" />
        <div className="absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-chalk/50" />
        <div className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chalk/70" />
        <div className="absolute inset-y-[28%] -left-0.5 w-9 border-2 border-chalk/50" />
        <div className="absolute inset-y-[28%] -right-0.5 w-9 border-2 border-chalk/50" />
      </div>
    </div>
  );
}
