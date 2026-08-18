import { RequireAuth } from "@/lib/auth/require-auth";

import { ProfileView } from "./profile-view";

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileView />
    </RequireAuth>
  );
}
