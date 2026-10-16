import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

// Placeholder until Phase 4 builds the dashboard (docs/specs/06-admin-module.md).
export default function AdminHome() {
  return (
    <section className="mx-auto max-w-2xl rounded-card border border-border bg-surface p-6 shadow-sm md:p-8">
      <h1 className="text-2xl text-secondary md:text-3xl">Admin panel</h1>
      <p className="mt-3 text-muted-foreground">
        You are logged in as an admin. Paintings, orders, custom requests, content and settings are
        added here in the next phases.
      </p>
      <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
        View store
      </Link>
    </section>
  );
}
