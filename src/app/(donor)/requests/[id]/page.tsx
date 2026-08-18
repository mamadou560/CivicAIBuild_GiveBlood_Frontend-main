import { notFound } from "next/navigation";

import { RequireAuth } from "@/lib/auth/require-auth";

import { AlertResponseScreen } from "./alert-response-screen";

export default async function BloodRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const requestId = Number(id);
  if (!Number.isFinite(requestId) || requestId <= 0) notFound();

  return (
    <RequireAuth>
      <AlertResponseScreen requestId={requestId} />
    </RequireAuth>
  );
}
