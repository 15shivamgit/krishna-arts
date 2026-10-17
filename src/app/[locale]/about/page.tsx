import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Reveal } from "@/components/motion/reveal";
import { mediaDate, MediaCard } from "@/components/storefront/media-card";
import { StoreImage } from "@/components/storefront/store-image";
import { YouTubeEmbed } from "@/components/storefront/youtube-embed";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSettings, localized } from "@/lib/settings";
import { youtubeId } from "@/lib/youtube";
import { getMedia, type Locale, type MediaEntry } from "@/services/catalog";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "about" }),
    getSettings(),
  ]);
  const story = localized(settings["about.story"], locale).replace(/^\[Sample\]\s*/, "");
  return pageMetadata({
    locale,
    path: "/about",
    title: t("title"),
    description: story.split("\n")[0]?.slice(0, 160),
  });
}

const TYPES: MediaEntry["type"][] = ["NEWS", "MELA", "VISIT"];

// About (07-pages.md): the artists' story and photos, then media grouped by type, newest first.
export default async function AboutPage({ params }: Props) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale: Locale = raw === "hi" ? "hi" : "en";
  const [t, th, settings, media] = await Promise.all([
    getTranslations("about"),
    getTranslations("home"),
    getSettings(),
    getMedia(locale),
  ]);
  const story = localized(settings["about.story"], locale).replace(/^\[Sample\]\s*/, "");
  const photos = settings["about.photos"];
  const groups = TYPES.map((type) => ({
    type,
    items: media
      .filter((item) => item.type === type)
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <section className="container grid gap-8 py-10 md:grid-cols-[3fr_2fr] md:py-14">
        <div className="space-y-4">
          <h1 className="gold-sheen inline-block text-secondary">{t("title")}</h1>
          <span aria-hidden className="block h-0.5 w-14 bg-brand" />
          <div className="space-y-4 text-lg leading-relaxed text-foreground/90">
            {story.split(/\n{2,}/).map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
        <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-card border border-border bg-surface-muted">
          <StoreImage
            src={settings["home.artistsImageUrl"] ?? settings["site.logoFullUrl"]}
            alt=""
            sizes="(min-width: 768px) 40vw, 90vw"
            priority
            fit={settings["home.artistsImageUrl"] ? "cover" : "contain"}
          />
        </div>
      </section>

      {photos.length > 0 ? (
        <section className="container pb-12">
          <Reveal>
            <h2 className="mb-4 text-secondary">{t("photos")}</h2>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {photos.map((url) => (
                <li
                  key={url}
                  className="relative aspect-square overflow-hidden rounded-media border border-border bg-surface-muted"
                >
                  <StoreImage src={url} alt="" sizes="(min-width: 768px) 25vw, 50vw" />
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      ) : null}

      {groups.length > 0 ? (
        <section id="media" className="scroll-mt-24 border-t border-border bg-surface-muted/40">
          <div className="container space-y-10 py-12 md:py-16">
            <h2 className="text-secondary">{t("media")}</h2>
            {groups.map((group) => (
              <Reveal key={group.type} className="space-y-4">
                <h3 className="font-sans text-lg font-semibold">{t(group.type)}</h3>
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => {
                    const video = youtubeId(item.url);
                    return (
                      <li key={item.id}>
                        {video ? (
                          <div className="space-y-2">
                            <YouTubeEmbed
                              id={video}
                              title={item.title}
                              playLabel={t("watch", { title: item.title })}
                            />
                            <p className="font-medium leading-snug">{item.title}</p>
                            {item.date ? (
                              <p className="text-xs text-muted-foreground">
                                {mediaDate(item.date, locale)}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <MediaCard item={item} typeLabel={t(group.type)} locale={locale} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      <section className="container py-12 text-center">
        <Reveal className="space-y-4">
          <h2 className="text-secondary">{t("customCta")}</h2>
          <Link href="/custom-order" prefetch={false} className={buttonVariants({ size: "lg" })}>
            {th("customButton")}
          </Link>
        </Reveal>
      </section>
    </>
  );
}
