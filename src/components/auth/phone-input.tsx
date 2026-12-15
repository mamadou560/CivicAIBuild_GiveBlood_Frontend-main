"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface PhoneInputProps
  extends Omit<React.ComponentProps<"input">, "prefix" | "value" | "onChange"> {
  id: string;
  value: string;
  onChange: (next: string) => void;
  invalid?: boolean;
  describedBy?: string;
}

export const PHONE_PREFIX = "+220";

function stripPrefix(value: string): string {
  if (value.startsWith(PHONE_PREFIX)) return value.slice(PHONE_PREFIX.length);
  return value;
}

export function PhoneInput({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  className,
  placeholder,
  ...rest
}: PhoneInputProps) {
  const local = stripPrefix(value ?? "");

  return (
    <div
      className={cn(
        "flex items-stretch rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive ring-3 ring-destructive/20",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex select-none items-center rounded-l-lg border-r border-input bg-slate-50 px-3 text-sm font-medium text-slate-700"
      >
        {PHONE_PREFIX}
      </span>
      <input
        {...rest}
        id={id}
        name={rest.name ?? "phone"}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={7}
        pattern="\d{7}"
        placeholder={placeholder ?? "7xxxxxxx"}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className="h-11 w-full min-w-0 rounded-r-lg bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
        value={local}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 7);
          onChange(digits ? `${PHONE_PREFIX}${digits}` : "");
        }}
      />
    </div>
  );
}
