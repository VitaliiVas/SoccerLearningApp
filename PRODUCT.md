# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Learners:** adults in the United States who are new to soccer and want to understand what is happening on the pitch: rules, tactics, terminology and the basics of the game. They use the app on phones and desktops about equally, in short sessions.
- **Admins:** the people who write lessons and quizzes. They work in the `/admin` area, usually at a desktop.

## Product Purpose

PitchIQ teaches soccer one short lesson at a time, in the spirit of Duolingo. A learner opens a lesson, reads it, passes its quiz when it has one, and earns XP. Success is a newcomer who keeps coming back and gradually understands the game well enough to follow a match.

## Positioning

Built for newcomers, not existing fans: bite-sized lessons on the basics, with XP and completion tracking that make steady progress visible.

## Operating Context

- Learners browse the lesson list, open a lesson, read its content, and complete it. Completing a lesson that has a quiz requires scoring 70% on it.
- Progress is tied to a Clerk account: total XP and completed lessons show on the home page when signed in. Lessons can be read signed out; completing one needs sign-in.
- Admins create, edit and delete lessons, and author each lesson's quiz: add, edit, reorder and delete multiple-choice questions with one correct answer.

## Capabilities and Constraints

- Frontend: Next.js (App Router), React, TypeScript, Tailwind CSS v4, Clerk for auth. Backend: FastAPI + PostgreSQL.
- Lesson fields: title, optional description, plain-text content (up to 4096 characters, whitespace preserved), XP reward.
- The quiz-taking API exists (`/lessons/{id}/quiz`, `/quiz/submit`, `/quiz/attempts`), but the learner quiz screen is not built yet.
- Planned after the MVP, not built: courses or learning paths, achievements and streaks, knowledge arenas and challenges, an AI study assistant.
- Component library: Aceternity UI (chosen by the owner for the new frontend).

## Brand Commitments

- Name: **PitchIQ**.
- Motion is used sparingly: one or two memorable moments are welcome, but lessons must read calmly and nothing should feel busy.

## Evidence on Hand

- No logo, imagery, testimonials, user counts or press exist. Do not invent learner numbers, ratings or endorsements.
- Lesson content comes from the database; the frontend has no seeded copy beyond UI text.

## Product Principles

1. Newcomer first: plain language, no assumed soccer knowledge.
2. Short and finishable: every lesson should feel doable in one sitting.
3. Progress you can see: XP and completion are the reward loop, so they stay visible and honest.
4. Calm reading: anything that competes with lesson text loses.

## Accessibility & Inclusion

- Works equally well on phone and desktop.
- Keep the existing loading, error, empty and retry states, `role="status"` / `role="alert"` announcements, and visible focus styles.
- Respect `prefers-reduced-motion` for every animated effect.
