import { IconArrowRight, IconTrophy } from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Spotlight } from "@/components/ui/spotlight";
import { chip, primaryButton, secondaryButton, xpChip } from "@/components/ui/classes";
import type { Lesson } from "@/types/lesson";
import { cn } from "@/lib/utils";

/** The lit stage: floodlight sweep, turf and chalk markings around any content. */
export function HeroStage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "turf-panel relative isolate flex min-h-[25rem] flex-col justify-center overflow-hidden rounded-lg border border-line px-6 py-10 sm:px-10 sm:py-12 lg:px-12",
        className,
      )}
    >
      <Spotlight className="-top-40 left-0 md:-top-24 md:left-40" />
      {/* Chalk markings: centre circle, halfway line and spot on the right edge. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-48 sm:block">
        <div className="absolute inset-y-0 right-14 border-l-2 border-chalk/40" />
        <div className="absolute top-1/2 -right-[5.5rem] size-72 -translate-y-1/2 rounded-full border-2 border-chalk/40" />
        <div className="absolute top-1/2 right-[3.15rem] size-3.5 -translate-y-1/2 rounded-full bg-chalk/80" />
      </div>
      <div className="relative z-10 max-w-[38rem]">{children}</div>
    </div>
  );
}

interface NextLessonHeroProps {
  lesson: Lesson;
  position: number;
  total: number;
  /** What the lesson is to this visitor, shown as the first chip. */
  label: string | null;
}

export default function NextLessonHero({ lesson, position, total, label }: NextLessonHeroProps) {
  return (
    <HeroStage>
      <h1 className="text-[2.5rem] leading-[1] font-extrabold tracking-[-0.035em] text-balance sm:text-5xl lg:text-[4rem]">
        {lesson.title}
      </h1>
      <ul className="mt-5 flex flex-wrap items-center gap-2" aria-label="About this lesson">
        {label && <li className={cn(chip, "border-flood/30 text-chalk")}>{label}</li>}
        <li className={chip}>
          Lesson {position} of {total}
        </li>
        <li className={xpChip}>{lesson.xp_reward} XP</li>
      </ul>
      {lesson.description && (
        <p className="mt-5 max-w-[34rem] text-lg leading-8 text-[#c3d1c8]">{lesson.description}</p>
      )}
      <Link href={`/lessons/${lesson.id}`} className={cn(primaryButton, "mt-8 px-6 py-3.5 text-base")}>
        Start lesson
        <IconArrowRight aria-hidden="true" size={20} />
      </Link>
    </HeroStage>
  );
}

export function AllCompleteHero({ totalXp }: { totalXp: number | null }) {
  return (
    <HeroStage>
      <IconTrophy aria-hidden="true" size={40} className="text-flood" />
      <h1 className="mt-4 text-[2.5rem] leading-[1] font-extrabold tracking-[-0.035em] text-balance sm:text-5xl">
        Every lesson finished.
      </h1>
      <p className="mt-5 max-w-[34rem] text-lg leading-8 text-[#c3d1c8]">
        {totalXp !== null ? `You’ve earned ${totalXp} XP. ` : ""}New lessons will show up here
        as soon as they’re added.
      </p>
      <a href="#lessons" className={cn(secondaryButton, "mt-8")}>
        Review a lesson
      </a>
    </HeroStage>
  );
}
