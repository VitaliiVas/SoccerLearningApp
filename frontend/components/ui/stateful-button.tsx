"use client";

import { motion, useAnimate } from "motion/react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Aceternity UI "Stateful Button": shows a spinner while the action runs and a
// check when it succeeds. Adapted so a failed action resets the button instead
// of leaving the spinner running, double clicks are ignored, and the caller
// hears about success only after the check has been seen.
interface StatefulButtonProps {
  /** Resolve true (or nothing) on success; resolve false or throw on failure. */
  onAction: () => Promise<boolean | void>;
  /** Called once the success check has shown. */
  onSuccess?: () => void;
  children: ReactNode;
  className?: string;
  busyLabel?: string;
  successLabel?: string;
}

type Phase = "idle" | "loading" | "success";

export function StatefulButton({
  onAction,
  onSuccess,
  children,
  className,
  busyLabel = "Working…",
  successLabel = "Done",
}: StatefulButtonProps) {
  const [scope, animate] = useAnimate();
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = phase !== "idle";

  const show = (selector: string) =>
    animate(selector, { width: "20px", scale: 1, display: "block" }, { duration: 0.2 });
  const hide = (selector: string) =>
    animate(selector, { width: "0px", scale: 0, display: "none" }, { duration: 0.2 });

  async function handleClick() {
    if (busy) return;
    setPhase("loading");
    await show(".loader");

    let ok = false;
    try {
      ok = (await onAction()) !== false;
    } catch {
      ok = false;
    }

    await hide(".loader");
    if (!ok) {
      setPhase("idle");
      return;
    }

    setPhase("success");
    await show(".check");
    await new Promise((resolve) => setTimeout(resolve, 700));
    onSuccess?.();
  }

  const label =
    phase === "loading" ? busyLabel : phase === "success" ? successLabel : children;

  return (
    <motion.button
      ref={scope}
      type="button"
      layout
      onClick={() => void handleClick()}
      aria-disabled={busy}
      className={cn(
        "inline-flex min-w-[10rem] cursor-pointer items-center justify-center gap-2 rounded-lg bg-flood px-6 py-3.5 text-base font-bold text-flood-ink shadow-[0_14px_34px_-16px_rgb(244_211_94/0.7)] transition-colors hover:bg-flood-bright aria-disabled:cursor-progress",
        className,
      )}
    >
      <motion.span layout className="flex items-center gap-2">
        <Loader />
        <Check />
        <motion.span layout>{label}</motion.span>
      </motion.span>
    </motion.button>
  );
}

function Loader() {
  return (
    <motion.svg
      aria-hidden="true"
      animate={{ rotate: [0, 360] }}
      initial={{ scale: 0, width: 0, display: "none" }}
      style={{ scale: 0.5, display: "none" }}
      transition={{ duration: 0.6, repeat: Infinity, ease: "linear" }}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="loader"
    >
      <path d="M12 3a9 9 0 1 0 9 9" />
    </motion.svg>
  );
}

function Check() {
  return (
    <motion.svg
      aria-hidden="true"
      initial={{ scale: 0, width: 0, display: "none" }}
      style={{ scale: 0.5, display: "none" }}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="check"
    >
      <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
      <path d="M9 12l2 2l4 -4" />
    </motion.svg>
  );
}
