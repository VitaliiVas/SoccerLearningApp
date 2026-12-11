interface ScoreboardProps {
  totalXp: number;
  completed: number;
  total: number;
}

/** The learner's numbers, set like a stadium scoreboard. */
export default function Scoreboard({ totalXp, completed, total }: ScoreboardProps) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-board shadow-[0_18px_40px_-22px_rgb(0_0_0/0.9)]">
      <div className="flex flex-col-reverse px-5 py-4">
        <dt className="mt-1.5 text-xs font-bold tracking-[0.16em] text-chalk-muted uppercase">
          Total XP
        </dt>
        <dd className="font-score text-6xl leading-[0.9] font-black text-flood tabular-nums">
          {totalXp}
        </dd>
      </div>
      <div className="flex flex-col-reverse border-l border-line px-5 py-4">
        <dt className="mt-1.5 text-xs font-bold tracking-[0.16em] text-chalk-muted uppercase">
          Lessons
        </dt>
        <dd className="font-score text-6xl leading-[0.9] font-black text-turf tabular-nums">
          {completed}
          <span className="text-chalk-muted/70">/</span>
          {total}
        </dd>
      </div>
    </dl>
  );
}
