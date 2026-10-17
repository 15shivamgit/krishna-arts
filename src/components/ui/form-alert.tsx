import { cn } from "@/lib/utils";

interface FormAlertProps {
  tone: "error" | "success" | "info";
  children: React.ReactNode;
}

export function FormAlert({ tone, children }: FormAlertProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
      className={cn(
        "rounded-btn border px-4 py-3 text-sm",
        tone === "error" && "border-destructive text-destructive",
        tone === "success" && "border-success text-success",
        tone === "info" && "border-border bg-surface-muted text-foreground",
      )}
    >
      {children}
    </div>
  );
}
