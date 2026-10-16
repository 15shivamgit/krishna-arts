"use client";

// Last-resort error page when a root layout itself fails. Inline styles: globals.css may not load.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "2rem",
          textAlign: "center",
          background: "#fffdf8",
          color: "#2b1d16",
        }}
      >
        <h1 style={{ fontSize: "1.75rem" }}>Something went wrong</h1>
        <p>Please try again. If it keeps happening, contact us on WhatsApp.</p>
        {error.digest ? (
          <p style={{ color: "#6b5a4c", fontSize: "0.875rem" }}>Reference: {error.digest}</p>
        ) : null}
        <button
          type="button"
          onClick={reset}
          style={{
            marginTop: "1rem",
            height: 44,
            padding: "0 1.25rem",
            borderRadius: 10,
            border: 0,
            background: "#8f6808",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
