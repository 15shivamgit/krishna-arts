"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";

/** Password field with a show/hide toggle. */
export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(
  (props, ref) => {
    const t = useTranslations("auth");
    const [visible, setVisible] = React.useState(false);
    return (
      <div className="relative">
        <Input ref={ref} type={visible ? "text" : "password"} className="pr-12" {...props} />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          className="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visible ? (
            <EyeOff className="size-5" strokeWidth={1.5} aria-hidden />
          ) : (
            <Eye className="size-5" strokeWidth={1.5} aria-hidden />
          )}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
