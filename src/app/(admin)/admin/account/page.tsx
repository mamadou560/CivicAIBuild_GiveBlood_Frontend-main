"use client";

import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import { createAdminPortalClient } from "@/lib/supabase/admin-client";

export default function AdminAccountPage() {
  const { admin } = useAdminAuth();
  if (!admin) return null;

  const role =
    admin.role === "moh_viewer"
      ? messages.admin.roles.mohViewer
      : messages.admin.roles.superAdmin;

  return (
    <section className="flex w-full max-w-3xl min-w-0 flex-col gap-6">
      <header className="min-w-0">
        <h1 className="page-title text-foreground">
          {messages.admin.account.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {messages.admin.account.description}
        </p>
      </header>

      <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:grid-cols-3 sm:p-6">
        <Item label={messages.admin.account.nameLabel} value={admin.name} />
        <Item label={messages.admin.account.emailLabel} value={admin.email} />
        <Item label={messages.admin.account.roleLabel} value={role} />
      </dl>

      <ChangePasswordCard email={admin.email} getClient={createAdminPortalClient} />
    </section>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-semibold break-words text-foreground">
        {value}
      </dd>
    </div>
  );
}
