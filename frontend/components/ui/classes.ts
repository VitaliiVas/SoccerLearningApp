// Class names shared across the app, in the Floodlit palette.
// Focus rings come from the global :focus-visible rule in globals.css.

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-flood px-5 py-2.5 text-sm font-bold text-flood-ink shadow-[0_10px_24px_-14px_rgb(244_211_94/0.7)] transition hover:bg-flood-bright active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-night/60 px-4 py-2.5 text-sm font-semibold text-chalk transition hover:border-chalk/35 hover:bg-pitch-raised disabled:cursor-not-allowed disabled:opacity-50";

export const dangerButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-foul/40 bg-night/60 px-4 py-2.5 text-sm font-semibold text-foul transition hover:bg-foul/10 disabled:cursor-not-allowed disabled:opacity-50";

export const iconButton =
  "inline-flex size-9 items-center justify-center rounded-lg border border-line text-chalk-muted transition hover:border-chalk/35 hover:bg-pitch-raised hover:text-chalk disabled:cursor-not-allowed disabled:opacity-30";

export const textLink =
  "inline-flex items-center gap-1.5 rounded font-semibold text-chalk-muted transition hover:text-chalk";

export const panel = "rounded-lg border border-line bg-pitch";

export const statusPanel =
  "rounded-lg border border-line bg-pitch p-6 text-chalk-muted";

export const alertPanel =
  "rounded-lg border border-foul/35 bg-foul/10 p-6 text-foul-soft";

export const alertTitle = "font-semibold text-foul";

export const retryButton =
  "mt-4 inline-flex items-center gap-2 rounded-lg bg-foul px-4 py-2 text-sm font-bold text-[#2a0d08] transition hover:bg-[#f39a8c]";

export const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-line bg-night/60 px-3 py-1 text-sm font-semibold text-chalk-muted";

export const xpChip =
  "inline-flex items-center rounded-full border border-flood/40 bg-night/60 px-3 py-0.5 font-score text-lg font-extrabold leading-snug tracking-wide text-flood tabular-nums";
