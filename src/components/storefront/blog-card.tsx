import { ArrowRight, BookOpen, Images, Newspaper, PlayCircle, type LucideIcon } from "lucide-react";
import { StoreImage } from "@/components/storefront/store-image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { BlogType } from "@/lib/validations/blog";
import type { BlogCard as BlogCardData } from "@/services/blog";

// Blog cards (07-pages.md, Blog): a picture with the post type, date and source, title and a
// couple of lines. Server components; the whole card is one link.

export const BLOG_TYPE_ICONS: Record<BlogType, LucideIcon> = {
  STORY: BookOpen,
  PHOTOS: Images,
  VIDEO: PlayCircle,
  NEWSPAPER: Newspaper,
};

export interface BlogCardLabels {
  types: Record<BlogType, string>;
  readMore: string;
  watch: string;
  featured: string;
  photoCount: (count: number) => string;
}

export function blogDate(date: string, locale: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function TypeBadge({
  type,
  label,
  className,
}: {
  type: BlogType;
  label: string;
  className?: string;
}) {
  const Icon = BLOG_TYPE_ICONS[type];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

function Picture({
  post,
  labels,
  sizes,
  priority = false,
  className,
}: {
  post: BlogCardData;
  labels: BlogCardLabels;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-surface-muted", className)}>
      <StoreImage
        src={post.cover}
        alt=""
        sizes={sizes}
        priority={priority}
        className="transition-transform duration-500 ease-smooth group-hover:scale-[1.04] motion-reduce:transition-none"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent"
      />
      <TypeBadge
        type={post.type}
        label={labels.types[post.type]}
        className="absolute left-3 top-3 bg-background/90 text-foreground shadow-sm"
      />
      {post.hasVideo ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm transition-transform duration-standard group-hover:scale-110">
            <PlayCircle className="size-10 text-white" strokeWidth={1.25} aria-hidden />
          </span>
        </span>
      ) : null}
      {post.photoCount > 1 ? (
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white">
          <Images className="size-3.5" aria-hidden />
          {labels.photoCount(post.photoCount)}
        </span>
      ) : null}
    </div>
  );
}

function Meta({ post, locale }: { post: BlogCardData; locale: string }) {
  return (
    <p className="text-xs font-medium uppercase tracking-wide text-accent">
      <time dateTime={post.publishedAt}>{blogDate(post.publishedAt, locale)}</time>
      {post.sourceName ? <span className="normal-case"> · {post.sourceName}</span> : null}
    </p>
  );
}

export function BlogCard({
  post,
  labels,
  locale,
}: {
  post: BlogCardData;
  labels: BlogCardLabels;
  locale: string;
}) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      prefetch={false}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-shadow duration-standard hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <Picture
        post={post}
        labels={labels}
        className="aspect-[4/3]"
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
      />
      <div className="flex flex-1 flex-col gap-2 p-4 md:p-5">
        <Meta post={post} locale={locale} />
        <h3 className="font-heading text-lg leading-snug text-foreground md:text-xl">
          {post.title}
        </h3>
        {post.excerpt ? (
          <p className="line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>
        ) : null}
        <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-medium text-primary">
          {post.hasVideo && post.type === "VIDEO" ? labels.watch : labels.readMore}
          <ArrowRight
            className="size-4 transition-transform duration-micro group-hover:translate-x-1"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}

/** The newest featured post, large, on top of the Blog page. */
export function FeaturedBlogCard({
  post,
  labels,
  locale,
}: {
  post: BlogCardData;
  labels: BlogCardLabels;
  locale: string;
}) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      prefetch={false}
      className="group grid overflow-hidden rounded-card border border-border bg-surface shadow-sm transition-shadow duration-standard hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring md:grid-cols-[3fr_2fr]"
    >
      <Picture
        post={post}
        labels={labels}
        priority
        className="aspect-[4/3] md:aspect-auto md:min-h-[22rem]"
        sizes="(min-width: 768px) 60vw, 100vw"
      />
      <div className="flex flex-col justify-center gap-3 p-5 md:p-8">
        <span className="inline-flex w-fit items-center rounded-full bg-highlight px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-highlight-foreground">
          {labels.featured}
        </span>
        <Meta post={post} locale={locale} />
        <h2 className="font-heading text-2xl leading-tight text-secondary md:text-3xl">
          {post.title}
        </h2>
        {post.excerpt ? (
          <p className="line-clamp-4 text-muted-foreground md:text-lg">{post.excerpt}</p>
        ) : null}
        <span className="inline-flex items-center gap-1 pt-1 font-medium text-primary">
          {post.hasVideo && post.type === "VIDEO" ? labels.watch : labels.readMore}
          <ArrowRight
            className="size-4 transition-transform duration-micro group-hover:translate-x-1"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}
