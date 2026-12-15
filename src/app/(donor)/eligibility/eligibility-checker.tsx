"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Clock, RotateCcw } from "lucide-react";

import { DonorPage } from "@/components/donor/donor-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/reports/date-range";
import { cn } from "@/lib/utils";

const t = messages.pages.eligibility;

type QuestionKey = keyof typeof t.questions;

/** Answer that allows donating, per the FAQ rules. */
const PASS: Record<QuestionKey, boolean> = {
  age: true,
  weight: true,
  health: true,
  pregnancy: false,
  interval: false,
};

const ORDER: QuestionKey[] = [
  "age",
  "weight",
  "health",
  "pregnancy",
  "interval",
];

export function EligibilityChecker() {
  const { donor, status } = useAuth();
  const today = new Date().toISOString().slice(0, 10);
  const nextEligible = donor?.next_eligible_date ?? null;
  // Signed-in donors with a recorded donation: use the real date instead of asking.
  const knowsInterval =
    status === "authenticated" && donor?.last_donation_date != null;
  const questions = knowsInterval
    ? ORDER.filter((q) => q !== "interval")
    : ORDER;

  const [answers, setAnswers] = useState<Partial<Record<QuestionKey, boolean>>>(
    {},
  );
  const step = questions.findIndex((q) => answers[q] === undefined);
  const done = step === -1;

  const failed = questions.filter(
    (q) => answers[q] !== undefined && answers[q] !== PASS[q],
  );
  const waitForDate =
    knowsInterval && nextEligible != null && nextEligible > today;
  const reasons: string[] = failed.map((q) => t.reasons[q]);
  if (waitForDate) reasons.push(t.reasons.interval);

  function answer(value: boolean) {
    if (done) return;
    setAnswers((prev) => ({ ...prev, [questions[step]]: value }));
  }

  function back() {
    const previous = done ? questions.length - 1 : step - 1;
    if (previous < 0) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questions[previous]];
      return next;
    });
  }

  return (
    <DonorPage title={t.title} description={t.subtitle}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {knowsInterval && nextEligible ? (
            <p className="surface rounded-2xl px-4 py-3 text-sm text-muted-foreground">
              {t.usingProfile(formatDate(nextEligible))}
            </p>
          ) : null}

          {!done ? (
            <div className="surface flex flex-col gap-6 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t.progress(step + 1, questions.length)}
                </p>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={questions.length}
                  aria-valuenow={step}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${(step / questions.length) * 100}%` }}
                  />
                </div>
              </div>
              <h2
                className="text-xl font-semibold tracking-tight text-foreground"
                aria-live="polite"
              >
                {t.questions[questions[step]]}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <Button type="button" size="lg" onClick={() => answer(true)}>
                  {t.yes}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => answer(false)}
                >
                  {t.no}
                </Button>
              </div>
              {step > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 self-start"
                  onClick={back}
                >
                  <ArrowLeft aria-hidden />
                  {t.back}
                </Button>
              ) : null}
            </div>
          ) : (
            <div
              className="surface flex flex-col gap-5 rounded-3xl p-6 sm:p-8"
              aria-live="polite"
            >
              {reasons.length === 0 ? (
                <div className="flex items-start gap-4">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-success-light text-success">
                    <CircleCheck aria-hidden className="size-6" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h2 className="text-xl font-semibold tracking-tight text-foreground">
                      {t.eligibleTitle}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {t.eligibleBody}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-4">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-warning-light text-warning">
                    <Clock aria-hidden className="size-6" />
                  </span>
                  <div className="flex flex-col gap-2">
                    <h2 className="text-xl font-semibold tracking-tight text-foreground">
                      {t.notYetTitle}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {t.notYetBody}
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                      {reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    {waitForDate && nextEligible ? (
                      <p className="text-sm font-medium text-foreground">
                        {t.nextDate(formatDate(nextEligible))}
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {reasons.length === 0 ? (
                  <Link
                    href={status === "authenticated" ? "/centres" : "/register"}
                    className={cn(buttonVariants({ size: "lg" }))}
                  >
                    {status === "authenticated" ? t.findCentre : t.registerCta}
                  </Link>
                ) : null}
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => setAnswers({})}
                >
                  <RotateCcw aria-hidden />
                  {t.startOver}
                </Button>
                <Button type="button" size="lg" variant="ghost" onClick={back}>
                  <ArrowLeft aria-hidden />
                  {t.back}
                </Button>
              </div>
            </div>
          )}
        </div>
        <aside
          className="surface flex flex-col gap-4 rounded-3xl p-6"
          aria-labelledby="donate-tips-title"
        >
          <h2
            id="donate-tips-title"
            className="text-base font-semibold text-foreground"
          >
            {t.tipsTitle}
          </h2>
          <ul className="flex flex-col gap-3">
            {t.tips.map((tip) => (
              <li
                key={tip}
                className="flex gap-3 text-sm text-muted-foreground"
              >
                <CircleCheck
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-primary"
                />
                {tip}
              </li>
            ))}
          </ul>
          <p className="rounded-2xl bg-primary-subtle px-4 py-3 text-sm font-medium text-primary">
            {t.tipsFooter}
          </p>
        </aside>
      </div>
    </DonorPage>
  );
}
