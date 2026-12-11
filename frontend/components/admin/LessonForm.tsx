"use client";

import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { LIMITS, type LessonInput } from "@/types/admin";
import { hintClass, labelClass, primaryButton, secondaryButton } from "./styles";

interface LessonFormProps {
  initial?: LessonInput;
  submitLabel: string;
  /** Throw to keep the form open and show the message. */
  onSubmit: (lesson: LessonInput) => Promise<void>;
  onCancel?: () => void;
  /** Clear the fields after a successful submit (for "new lesson"). */
  resetOnSuccess?: boolean;
}

const EMPTY: LessonInput = { title: "", description: "", content: "", xp_reward: 10 };

export default function LessonForm({
  initial = EMPTY,
  submitLabel,
  onSubmit,
  onCancel,
  resetOnSuccess = false,
}: LessonFormProps) {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [content, setContent] = useState(initial.content);
  const [xp, setXp] = useState(String(initial.xp_reward));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const xpReward = Number(xp);
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }
    if (!Number.isInteger(xpReward) || xpReward < 0) {
      setError("XP reward must be a whole number of 0 or more.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        content,
        xp_reward: xpReward,
      });
      if (resetOnSuccess) {
        setTitle(EMPTY.title);
        setDescription(EMPTY.description);
        setContent(EMPTY.content);
        setXp(String(EMPTY.xp_reward));
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the lesson.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
      <label className={labelClass}>
        Title
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={LIMITS.title}
          required
        />
      </label>
      <label className={labelClass}>
        Description
        <Textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={LIMITS.description}
          rows={2}
        />
      </label>
      <label className={labelClass}>
        Content
        <Textarea
          className="font-mono text-sm leading-6"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={LIMITS.content}
          rows={10}
          required
        />
        <span className={hintClass}>
          {content.length} / {LIMITS.content}
        </span>
      </label>
      <label className={`${labelClass} max-w-40`}>
        XP reward
        <Input
          className="font-score text-lg font-bold tracking-wide tabular-nums"
          type="number"
          min={0}
          step={1}
          value={xp}
          onChange={(event) => setXp(event.target.value)}
          required
        />
      </label>

      {error && (
        <p role="alert" className="rounded-md border border-foul/35 bg-foul/10 px-4 py-3 text-sm text-foul-soft">
          {error}
        </p>
      )}

      <div className="flex gap-3 pt-1">
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving} className={secondaryButton}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
