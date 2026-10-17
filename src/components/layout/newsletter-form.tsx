"use client";

import { Loader2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useErrorText } from "@/components/forms/use-error-text";
import { apiRequest } from "@/lib/client-api";
import { cn } from "@/lib/utils";

// Footer "Join our community" (from Kratavo): one email field on the maroon band. Labels come from
// the footer (server), errors use the shared validation messages. It is on every page, so it
// checks the address with a simple pattern instead of loading the form library; the server
// validates fully.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function NewsletterForm({
  labels,
}: {
  labels: {
    email: string;
    placeholder: string;
    subscribe: string;
    subscribing: string;
    done: string;
  };
}) {
  const id = useId();
  const { text, apiError } = useErrorText();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError(text("validation.emailInvalid") ?? null);
      return;
    }
    setStatus("sending");
    setError(null);
    const result = await apiRequest("/api/newsletter", "POST", { email: email.trim(), website });
    if (result.ok) {
      setStatus("done");
      setEmail("");
    } else {
      setStatus("idle");
      setError(text(result.error.fields?.email) ?? apiError(result.error));
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="w-full">
      <label htmlFor={id} className="sr-only">
        {labels.email}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
        <input
          id={id}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder={labels.placeholder}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (status === "done") setStatus("idle");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-status`}
          className="h-11 min-w-0 flex-auto rounded-btn border border-transparent bg-[#fffdf8] px-3 text-base text-[#2b1d16] placeholder:text-[#6f5a4c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-btn bg-brand px-5 font-medium text-[#2b1d16] transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fffdf8] disabled:opacity-60"
        >
          {status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {status === "sending" ? labels.subscribing : labels.subscribe}
        </button>
      </div>
      {/* Honeypot: hidden from people, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>
      <p
        id={`${id}-status`}
        role={error ? "alert" : "status"}
        aria-live="polite"
        className={cn("mt-2 min-h-5 text-sm", error ? "text-[#ffd2c8]" : "text-[#d9f2e1]")}
      >
        {error ?? (status === "done" ? labels.done : "")}
      </p>
    </form>
  );
}
