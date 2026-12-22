"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface CodeInputProps {
  /** Number of digit boxes. */
  length: number;
  value: string;
  onChange: (value: string) => void;
  /** Called once every box holds a digit. */
  onComplete?: (value: string) => void;
  /** id of the first box, so a <Label htmlFor> focuses it. */
  id?: string;
  disabled?: boolean;
  "aria-describedby"?: string;
}

/**
 * One box per digit for one-time codes. Typing advances, Backspace steps
 * back, arrows move, and pasting (or phone autofill) fills every box.
 */
export function CodeInput({
  length,
  value,
  onChange,
  onComplete,
  id,
  disabled,
  "aria-describedby": describedBy,
}: CodeInputProps) {
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");
  // Box to focus once the new value has rendered (focusing earlier would be
  // undone by onFocus, which still sees the old value).
  const pendingFocus = React.useRef<number | null>(null);

  const focusBox = (index: number) => {
    const box = refs.current[Math.max(0, Math.min(length - 1, index))];
    box?.focus();
    box?.select();
  };

  React.useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const index = pendingFocus.current;
    pendingFocus.current = null;
    focusBox(index);
  });

  // Cleared after a wrong code: start again from the first box.
  const wasDisabled = React.useRef(disabled);
  React.useEffect(() => {
    if (wasDisabled.current && !disabled && value === "") focusBox(0);
    wasDisabled.current = disabled;
  });

  const commit = (next: string, focusIndex: number) => {
    const clean = next.replace(/\D/g, "").slice(0, length);
    if (clean === value) {
      focusBox(focusIndex);
    } else {
      pendingFocus.current = focusIndex;
      onChange(clean);
    }
    if (clean.length === length) onComplete?.(clean);
  };

  const handleChange = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, "");
    if (!typed) return;
    // Several digits at once: paste or autofill into one box.
    if (typed.length > 1) {
      const merged = (value.slice(0, index) + typed).slice(0, length);
      commit(merged, merged.length);
      return;
    }
    const chars = digits.slice();
    chars[index] = typed;
    // Keep the code contiguous: stop at the first empty box.
    const firstGap = chars.findIndex((c) => c === "");
    const next = (firstGap === -1 ? chars : chars.slice(0, firstGap)).join("");
    commit(next, index + 1);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) {
        commit(value.slice(0, index), index);
      } else if (index > 0) {
        commit(value.slice(0, index - 1), index - 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    const merged = pasted.slice(0, length);
    commit(merged, merged.length);
  };

  const half = Math.ceil(length / 2);

  return (
    <div role="group" aria-describedby={describedBy} className="flex items-center justify-between gap-1.5 sm:gap-2">
      {digits.map((digit, index) => (
        <React.Fragment key={index}>
          {length >= 6 && index === half ? (
            <span aria-hidden className="text-muted-foreground">
              –
            </span>
          ) : null}
          <input
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={index === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            maxLength={index === 0 ? length : 1}
            aria-label={`Digit ${index + 1} of ${length}`}
            disabled={disabled}
            value={digit}
            // Only the next empty box (or a filled one) can take focus by click.
            onFocus={(event) => {
              if (index > value.length) focusBox(value.length);
              else event.currentTarget.select();
            }}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            className={cn(
              "h-12 w-full min-w-0 max-w-12 rounded-lg border border-input bg-card text-center shadow-xs text-xl font-semibold text-foreground tabular-nums outline-none transition-colors",
              "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              "disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
            )}
          />
        </React.Fragment>
      ))}
    </div>
  );
}
