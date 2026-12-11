"use client";

import { IconPlus, IconX } from "@tabler/icons-react";
import { useId, useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { LIMITS, type QuestionInput } from "@/types/admin";
import { labelClass, primaryButton, secondaryButton } from "./styles";

interface QuestionFormProps {
  initial?: QuestionInput;
  submitLabel: string;
  /** Throw to keep the form open and show the message. */
  onSubmit: (question: QuestionInput) => Promise<void>;
  onCancel?: () => void;
  resetOnSuccess?: boolean;
}

const EMPTY: QuestionInput = {
  prompt: "",
  options: [
    { text: "", is_correct: true },
    { text: "", is_correct: false },
  ],
};

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

export default function QuestionForm({
  initial = EMPTY,
  submitLabel,
  onSubmit,
  onCancel,
  resetOnSuccess = false,
}: QuestionFormProps) {
  const groupName = useId();
  const [prompt, setPrompt] = useState(initial.prompt);
  const [options, setOptions] = useState(initial.options.map((option) => option.text));
  const [correct, setCorrect] = useState(
    Math.max(0, initial.options.findIndex((option) => option.is_correct)),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setOption(index: number, text: string) {
    setOptions((current) => current.map((value, i) => (i === index ? text : value)));
  }

  function removeOption(index: number) {
    setOptions((current) => current.filter((_, i) => i !== index));
    setCorrect((current) => (current === index ? 0 : current > index ? current - 1 : current));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim()) {
      setError("The question needs a prompt.");
      return;
    }
    if (options.some((text) => !text.trim())) {
      setError("Fill in every answer, or remove the empty ones.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        prompt: prompt.trim(),
        options: options.map((text, i) => ({ text: text.trim(), is_correct: i === correct })),
      });
      if (resetOnSuccess) {
        setPrompt(EMPTY.prompt);
        setOptions(EMPTY.options.map((option) => option.text));
        setCorrect(0);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the question.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
      <label className={labelClass}>
        Question
        <Textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={LIMITS.prompt}
          rows={2}
          required
        />
      </label>

      <fieldset>
        <legend className={labelClass}>Answers: select the correct one</legend>
        <ul className="mt-2 space-y-2">
          {options.map((text, index) => (
            <li key={index} className="flex items-center gap-3">
              <input
                type="radio"
                name={groupName}
                checked={correct === index}
                onChange={() => setCorrect(index)}
                aria-label={`Answer ${index + 1} is correct`}
                className="size-4 shrink-0 accent-turf"
              />
              <div className="min-w-0 flex-1 [&>div]:mt-0">
                <Input
                  value={text}
                  onChange={(event) => setOption(index, event.target.value)}
                  maxLength={LIMITS.optionText}
                  placeholder={`Answer ${index + 1}`}
                  aria-label={`Answer ${index + 1}`}
                  required
                />
              </div>
              <button
                type="button"
                onClick={() => removeOption(index)}
                disabled={options.length <= MIN_OPTIONS}
                aria-label={`Remove answer ${index + 1}`}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-chalk-muted transition hover:bg-foul/10 hover:text-foul disabled:invisible"
              >
                <IconX aria-hidden="true" size={18} />
              </button>
            </li>
          ))}
        </ul>
        {options.length < MAX_OPTIONS && (
          <button
            type="button"
            onClick={() => setOptions((current) => [...current, ""])}
            className="mt-3 inline-flex items-center gap-1.5 rounded text-sm font-semibold text-turf transition hover:text-chalk"
          >
            <IconPlus aria-hidden="true" size={16} />
            Add answer
          </button>
        )}
      </fieldset>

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
