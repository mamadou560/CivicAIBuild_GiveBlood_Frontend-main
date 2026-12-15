import { RequireAuth } from "@/lib/auth/require-auth";

import { HistoryView } from "./history-view";

export default function HistoryPage() {
  return (
    <RequireAuth>
      <HistoryView />
    </RequireAuth>
  );
}
