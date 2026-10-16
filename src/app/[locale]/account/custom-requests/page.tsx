import { Brush } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountEmpty } from "@/components/account/account-empty";
import { CustomStatusChip } from "@/components/account/order-status-badge";
import { StoreImage } from "@/components/storefront/store-image";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatINR } from "@/lib/money";
import { requireUserPage } from "@/lib/session";
import { listCustomerRequests } from "@/services/custom-requests";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "custom" });
  return { title: t("listTitle") };
}

// My custom requests (07-pages.md, Account): status, quote and "action needed", newest first.
export default async function CustomRequestsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUserPage(locale, "/account/custom-requests");
  const [t, page] = await Promise.all([
    getTranslations("custom"),
    listCustomerRequests(user.id, { limit: 50 }),
  ]);

  if (page.items.length === 0) {
    return (
      <AccountEmpty
        title={t("listTitle")}
        text={t("empty")}
        action={{ href: "/custom-order", label: t("requestCta") }}
      />
    );
  }

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl text-secondary">{t("listTitle")}</h2>
        <Link href="/custom-order" className={buttonVariants({ size: "sm", variant: "outline" })}>
          {t("requestCta")}
        </Link>
      </div>
      <ul className="space-y-3">
        {page.items.map((request) => (
          <li key={request.requestNumber}>
            <Link
              href={`/account/custom-requests/${request.requestNumber}`}
              className="flex gap-4 rounded-card border border-border bg-surface p-3 transition-colors hover:border-primary/60 md:p-4"
            >
              <span className="relative flex aspect-[4/5] w-16 shrink-0 items-center justify-center overflow-hidden rounded-media border border-border bg-surface-muted">
                {request.image ? (
                  <StoreImage src={request.image} alt="" sizes="64px" />
                ) : (
                  <Brush className="size-6 text-muted-foreground" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {t("request", { number: request.requestNumber })}
                  </span>
                  <CustomStatusChip status={request.status} label={t(request.status)} />
                  {request.actionNeeded ? (
                    <span className="rounded-full bg-highlight px-2 py-0.5 text-xs font-medium text-highlight-foreground">
                      {t("actionNeeded")}
                    </span>
                  ) : null}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">
                  {request.description}
                </span>
                <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{t("requestedOn", { date: date(request.createdAt) })}</span>
                  {request.quotedPrice ? (
                    <span className="font-semibold tabular-nums text-foreground">
                      {t("quoteShort", { amount: formatINR(request.quotedPrice) })}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
