import { RequireAuth } from "@/lib/auth/require-auth";

import { InboxView } from "./inbox-view";

export default function InboxPage() {
  return (
    <RequireAuth>
      <InboxView />
    </RequireAuth>
  );
}
