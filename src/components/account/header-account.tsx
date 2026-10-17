"use client";

import { Heart, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useViewer } from "@/components/account/viewer-provider";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Header heart with the number of saved paintings (shown once above zero). */
export function WishlistLink({ className }: { className?: string }) {
  const t = useTranslations("wishlist");
  const { count } = useViewer();
  return (
    <Link
      href="/account/wishlist"
      prefetch={false}
      className={cn("relative", className)}
      aria-label={count > 0 ? t("linkCount", { count }) : t("title")}
      title={t("title")}
    >
      <Heart className="size-5" strokeWidth={1.5} aria-hidden />
      {count > 0 ? (
        <span
          key={count}
          aria-hidden
          className="absolute right-1 top-1 inline-flex min-w-4 animate-cart-bounce items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-semibold tabular-nums leading-4 text-secondary-foreground"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Account button: the person icon for guests; signed in, the profile photo or the first letter of
 * the name, plus the first name on wide screens (from Kratavo).
 */
export function AccountLink({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { user } = useViewer();
  const [imageFailed, setImageFailed] = useState<string | null>(null);
  const firstName = user?.name.trim().split(/\s+/)[0] ?? null;
  const initial = (user?.name.trim().charAt(0) || "A").toUpperCase();
  const showImage = Boolean(user?.image) && imageFailed !== user?.image;

  return (
    <Link
      href="/account"
      prefetch={false}
      className={cn(className, firstName && "lg:w-auto lg:gap-2 lg:px-2")}
      aria-label={firstName ? t("accountOf", { name: firstName }) : t("account")}
      title={t("account")}
    >
      {!user ? (
        <UserRound className="size-5" strokeWidth={1.5} aria-hidden />
      ) : showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny avatar, already sized by Cloudinary
        <img
          src={user.image!.replace(
            "/image/upload/",
            "/image/upload/c_fill,g_face,w_64,h_64,q_auto,f_auto/",
          )}
          alt=""
          width={32}
          height={32}
          onError={() => setImageFailed(user.image)}
          className="size-8 rounded-full border border-border object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="inline-flex size-8 items-center justify-center rounded-full bg-secondary font-heading text-sm font-semibold text-secondary-foreground"
        >
          {initial}
        </span>
      )}
      {firstName ? (
        <span className="hidden max-w-[7rem] truncate text-sm font-medium lg:inline">
          {firstName}
        </span>
      ) : null}
    </Link>
  );
}
