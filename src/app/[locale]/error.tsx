"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("error");
  return (
    <section className="container py-20 text-center">
      <h1 className="text-secondary">{t("title")}</h1>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">{t("text")}</p>
      {error.digest ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("reference")}: {error.digest}
        </p>
      ) : null}
      <Button className="mt-8" onClick={reset}>
        {t("retry")}
      </Button>
    </section>
  );
}
