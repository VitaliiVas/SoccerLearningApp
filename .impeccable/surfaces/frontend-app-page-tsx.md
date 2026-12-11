---
version: 1
slug: "frontend-app-page-tsx"
primary_target: "frontend/app/page.tsx"
related_targets: ["frontend/app/lessons/[lessonId]/page.tsx","frontend/app/admin/page.tsx","frontend/app/admin/lessons/[lessonId]/page.tsx"]
---

# PitchIQ app shell: home, lesson, admin

## Scope and mode

- Home (`/`, lesson list): Operate. The learner finds and starts their next lesson.
- Lesson (`/lessons/[id]`): Read. The learner reads one lesson calmly and completes it.
- Admin (`/admin`, `/admin/lessons/[id]`): Operate. Admins write lessons and quizzes, mostly on desktop.
- Component layer: Aceternity UI (owner's choice), restyled into the world below. Motion sparingly (owner's constraint).

## Audience, job, action

US newcomers to soccer, phone and desktop equally, short sessions. Job: know what to do next, do it, see progress grow. Primary action: Start lesson (home), Complete lesson (lesson page).

## Constraints

- Keep every existing loading, error, empty, retry and signed-out state, with `role="status"` / `role="alert"`.
- No invented facts: lessons have no duration, category or difficulty; no user counts or claims.
- Learner quiz screen is not built yet; completing a lesson with a quiz returns an API error, shown as today.

## Direction contract

THESIS: The home screen puts one thing under the floodlight: the learner's next lesson, staged large with a single yellow Start action. It refuses the category default of an equal-weight card grid where every lesson competes for the first look.

OWN-WORLD: A night match. Ground #08170F with faint 120px mown-turf stripes; pitch surfaces #10261C; chalk #EEF3EA type and 2px chalk markings (halfway line, centre circle, penalty boxes, corner-flag arcs on completed cards). Floodlight yellow #F4D35E is reserved for XP and the primary action; turf green #2FA866 marks completion. Hanken Grotesk for UI text; Big Shoulders scoreboard numerals for every number. Aceternity components wear this palette, never their stock neutrals.

STORY: A newcomer sees which lesson to do next and what it is worth, starts it in one tap, reads it calmly, completes it, and comes back to a fuller pitch and a higher scoreboard. A signed-out visitor gets the first lesson and a sign-up panel where the scoreboard would be.

FIRST VIEWPORT: Desktop: 64px sticky nav (wordmark left; Lessons and Admin links; account right). Below, a two-column stage (1fr / 380px). Left: a lit hero panel, at least 400px tall, where an Aceternity Spotlight sweeps in once from the top left; chalk halfway line and centre circle on its right edge; the next lesson's title at about 64px, meta chips (position, XP), its description, and the yellow "Start lesson" button. Right: the scoreboard (Total XP; Lessons done x/y at about 72px scoreboard numerals) above the chalk-pitch progress panel. "All lessons" starts below the stage. Mobile: hero, then scoreboard and pitch, then the list.

FORM: Floodlit (stadium floodlights at night), composition "Up Next, Under the Lights". The user steered the roll to the category standard, chose the Floodlit styling (my grounded #1 in that safer hand), then picked this variant from three Floodlit layouts. seed:c484a41b71071d13. Signature moves: the progress bar drawn as a chalk-lined pitch filling goal to goal; one floodlight sweep on load. Motion budget: the sweep is the only autonomous animation; the sliding hover highlight on lesson cards, the tracing beam beside lesson text and the stateful Complete button are interaction feedback; all honour prefers-reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Learner quiz screen (API exists, UI not built).
- Whether the raw Clerk ID in the nav was wanted; the redesign drops it from the nav.
