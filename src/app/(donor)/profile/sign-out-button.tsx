"use client";

import * as React from "react";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";

export function ProfileSignOutButton() {
  const { logout } = useAuth();
  const [pending, setPending] = React.useState(false);

  const handleClick = async () => {
    if (pending) return;
    setPending(true);
    try {
      await logout();
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={pending}
      className="h-11 w-full border-border bg-card text-primary hover:bg-primary-subtle"
    >
      <LogOut aria-hidden className="mr-2 size-4" />
      {messages.auth.signOut}
    </Button>
  );
}
