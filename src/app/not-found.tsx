import Link from "next/link";
import "./globals.css";

// Paths outside the locale routing (e.g. /admin before Phase 3). Plain English, no layout chrome.
export default function GlobalNotFound() {
  return (
    <html lang="en-IN">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
        <main>
          <h1 className="font-heading text-3xl font-semibold">Page not found</h1>
          <p className="mt-2 text-muted-foreground">The page you are looking for does not exist.</p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center rounded-btn bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            Back to home
          </Link>
        </main>
      </body>
    </html>
  );
}
