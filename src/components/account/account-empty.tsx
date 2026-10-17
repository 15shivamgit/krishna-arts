import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Empty state with one clear next step (orders and custom requests until their phases). */
export function AccountEmpty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: { href: string; label: string };
}) {
  return (
    <div className="rounded-card border border-dashed border-border bg-surface p-8 text-center">
      <p className="font-heading text-xl">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{text}</p>
      <Link
        href={action.href}
        className={buttonVariants({ variant: "outline", className: "mt-6" })}
      >
        {action.label}
      </Link>
    </div>
  );
}
