import type { ReactNode } from "react";
import { FormField } from "@/components/ui/form-field";

/** FormField with a `data-field` hook so a failed save can scroll to the first wrong input. */
export function Field({
  name,
  label,
  error,
  hint,
  children,
  className,
}: {
  name: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-field={name} className={className}>
      <FormField id={fieldId(name)} label={label} error={error} hint={hint}>
        {children}
      </FormField>
    </div>
  );
}

/** "home.trustChips.0.en" -> "home-trustChips-0-en" (valid, stable DOM id). */
export function fieldId(name: string): string {
  return name.replace(/\./g, "-");
}

/** aria props for the control inside a Field. */
export function fieldAria(name: string, error?: string, hint?: string) {
  const id = fieldId(name);
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

/** A titled group of fields on long forms. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 md:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-secondary">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
