"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

type Status = "loading" | "ok" | "db-down" | "error";

interface HealthBody {
  success: boolean;
  data?: { server: string; database: "ok" | "down" };
}

/** Phase 1 check that the API and MySQL are reachable. Replaced by real content in Phase 6. */
export function SetupStatus() {
  const t = useTranslations("home");
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<HealthBody>)
      .then((body) => setStatus(body.data?.database === "ok" ? "ok" : "db-down"))
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setStatus("error");
      });
    return () => controller.abort();
  }, []);

  const text = {
    loading: t("statusLoading"),
    ok: t("statusOk"),
    "db-down": t("statusDbDown"),
    error: t("statusError"),
  }[status];

  return (
    <div className="mx-auto max-w-md rounded-card border border-border bg-surface p-5 shadow-sm">
      <h2 className="font-sans text-base font-semibold">{t("status")}</h2>
      <p
        role="status"
        className={cn(
          "mt-2 flex items-center gap-2 text-sm",
          status === "ok" && "text-success",
          (status === "db-down" || status === "error") && "text-destructive",
          status === "loading" && "text-muted-foreground",
        )}
      >
        {status === "loading" ? <Spinner className="size-4" label="" /> : null}
        {text}
      </p>
    </div>
  );
}
