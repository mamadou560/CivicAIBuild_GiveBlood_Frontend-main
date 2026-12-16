"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { messages } from "@/lib/i18n/messages";
import { createClient } from "@/lib/supabase/client";

export default function AuthConfirmPage() {
  const router = useRouter();

  React.useEffect(() => {
    const hash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : "";
    const hashParams = new URLSearchParams(hash);
    const query = new URLSearchParams(window.location.search);

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    const error = hashParams.get("error") ?? query.get("error");
    const errorDescription =
      hashParams.get("error_description") ?? query.get("error_description") ?? "";

    const isReset =
      hashParams.get("type") === "recovery" ||
      query.get("next") === "/reset-password";

    void (async () => {
      if (error) {
        if (isReset) {
          router.replace("/reset-password?error=invalid");
          return;
        }
        const expired = /expir/i.test(`${error} ${errorDescription}`);
        router.replace(
          expired ? "/verify-email?error=expired" : "/verify-email?error=invalid",
        );
        return;
      }

      if (accessToken && refreshToken) {
        const supabase = createClient();
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (isReset) {
          router.replace(
            sessionError ? "/reset-password?error=invalid" : "/reset-password",
          );
          return;
        }
        router.replace(
          sessionError
            ? "/verify-email?error=invalid"
            : "/verify-email?status=verified",
        );
        return;
      }

      router.replace(
        isReset ? "/reset-password?error=invalid" : "/verify-email?error=invalid",
      );
    })();
  }, [router]);

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-4 px-4 py-8">
      <h1 className="page-title text-slate-900">
        {messages.auth.verifyEmailTitle}
      </h1>
      <p className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 aria-hidden className="size-4 animate-spin" />
        {messages.auth.verifyEmailSuccess}
      </p>
    </section>
  );
}