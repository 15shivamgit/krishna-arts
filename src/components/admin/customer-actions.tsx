"use client";

import { ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { adminErrorMessage } from "@/components/admin/form-utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";

type Action = "deactivate" | "reactivate" | "makeAdmin" | "removeAdmin";

const COPY: Record<Action, { title: string; description: string; confirm: string; done: string }> =
  {
    deactivate: {
      title: "Deactivate this account?",
      description:
        "They are signed out and cannot log in. Their orders and details are kept. You can reactivate them any time.",
      confirm: "Deactivate",
      done: "Account deactivated.",
    },
    reactivate: {
      title: "Reactivate this account?",
      description: "They can log in again with their old password.",
      confirm: "Reactivate",
      done: "Account reactivated.",
    },
    makeAdmin: {
      title: "Make this person an admin?",
      description:
        "They will see and change everything in this admin panel: orders, customers and settings. Only do this for family or staff you trust.",
      confirm: "Make admin",
      done: "They are now an admin. They need to log in again.",
    },
    removeAdmin: {
      title: "Remove admin access?",
      description: "They become a normal customer and lose access to this admin panel at once.",
      confirm: "Remove admin",
      done: "Admin access removed.",
    },
  };

export function CustomerActions({
  id,
  role,
  isActive,
  isSelf,
}: {
  id: string;
  role: "CUSTOMER" | "ADMIN";
  isActive: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [action, setAction] = useState<Action | null>(null);

  async function confirm() {
    if (!action) return;
    const body =
      action === "deactivate"
        ? { isActive: false }
        : action === "reactivate"
          ? { isActive: true }
          : { role: action === "makeAdmin" ? "ADMIN" : "CUSTOMER" };
    const result = await apiRequest(`/api/admin/customers/${id}`, "PATCH", body);
    if (!result.ok) {
      toast.error(adminErrorMessage(result.error));
      return;
    }
    toast.success(COPY[action].done);
    router.refresh();
  }

  if (isSelf) {
    return (
      <p className="text-sm text-muted-foreground">
        This is your own account. Another admin can change its role.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {role === "ADMIN" ? (
        <Button variant="outline" onClick={() => setAction("removeAdmin")}>
          <ShieldOff className="size-4" aria-hidden />
          Remove admin
        </Button>
      ) : (
        <Button variant="outline" onClick={() => setAction("makeAdmin")} disabled={!isActive}>
          <ShieldCheck className="size-4" aria-hidden />
          Make admin
        </Button>
      )}
      {isActive ? (
        <Button
          variant="ghost"
          className="text-destructive"
          onClick={() => setAction("deactivate")}
        >
          <UserX className="size-4" aria-hidden />
          Deactivate
        </Button>
      ) : (
        <Button variant="outline" onClick={() => setAction("reactivate")}>
          <UserCheck className="size-4" aria-hidden />
          Reactivate
        </Button>
      )}
      <ConfirmDialog
        open={action !== null}
        onOpenChange={(open) => !open && setAction(null)}
        title={action ? COPY[action].title : ""}
        description={action ? COPY[action].description : ""}
        confirmLabel={action ? COPY[action].confirm : ""}
        destructive={action === "deactivate" || action === "removeAdmin"}
        onConfirm={confirm}
      />
    </div>
  );
}
