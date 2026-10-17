"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function AdminLogout() {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Log out"
      title="Log out"
      onClick={() => void signOut({ callbackUrl: "/" })}
    >
      <LogOut className="size-5" strokeWidth={1.5} aria-hidden />
    </Button>
  );
}
