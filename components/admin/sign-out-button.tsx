"use client";

import { ADMIN_CHAT_STORAGE_KEY } from "@/components/admin-agent-chat";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/admin-actions";

export function SignOutButton() {
  return (
    <form
      action={logoutAction}
      onSubmit={() => sessionStorage.removeItem(ADMIN_CHAT_STORAGE_KEY)}
    >
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}
