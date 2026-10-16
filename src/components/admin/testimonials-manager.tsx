"use client";

import { ContentManager } from "@/components/admin/content-manager";
import { Field, fieldAria } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { StatusBadge } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { testimonialInputSchema } from "@/lib/validations/content";
import type { AdminTestimonial } from "@/services/testimonials";

interface TestimonialForm {
  name: string;
  city: string;
  quoteEn: string;
  quoteHi: string;
  photoUrl: string;
  isPublished: boolean;
}

const BLANK: TestimonialForm = {
  name: "",
  city: "",
  quoteEn: "",
  quoteHi: "",
  photoUrl: "",
  isPublished: true,
};

export function TestimonialsManager({
  items,
  cloudinaryConfigured,
}: {
  items: AdminTestimonial[];
  cloudinaryConfigured: boolean;
}) {
  return (
    <ContentManager<AdminTestimonial, TestimonialForm>
      endpoint="/api/admin/testimonials"
      noun="testimonial"
      items={items}
      isEnabled={(item) => item.isPublished}
      enabledLabel="Published"
      itemName={(item) => item.name}
      empty="No testimonials yet. Add what a happy buyer said about your painting."
      viewHref="/"
      note="The home page shows this section only when at least one is published."
      schema={testimonialInputSchema}
      blank={BLANK}
      toForm={(item) => ({
        name: item.name,
        city: item.city ?? "",
        quoteEn: item.quoteEn,
        quoteHi: item.quoteHi ?? "",
        photoUrl: item.photoUrl ?? "",
        isPublished: item.isPublished,
      })}
      toPayload={(form) => form}
      summary={(item) => (
        <div className="flex items-start gap-3">
          {item.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of any host
            <img
              src={item.photoUrl}
              alt=""
              className="size-12 shrink-0 rounded-full border border-border object-cover"
            />
          ) : (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-muted font-heading text-lg text-secondary">
              {item.name.charAt(0)}
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <p className="font-medium">
              {item.name}
              {item.city ? <span className="text-muted-foreground"> · {item.city}</span> : null}
            </p>
            <p className="line-clamp-2 text-sm text-muted-foreground">“{item.quoteEn}”</p>
            {!item.isPublished ? <StatusBadge status="hidden" /> : null}
          </div>
        </div>
      )}
      fields={({ form, set, errors }) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="name" label="Name" error={errors.name}>
              <Input
                {...fieldAria("name", errors.name)}
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                maxLength={100}
              />
            </Field>
            <Field name="city" label="City (optional)" error={errors.city}>
              <Input
                {...fieldAria("city", errors.city)}
                value={form.city}
                onChange={(event) => set("city", event.target.value)}
                maxLength={100}
              />
            </Field>
          </div>
          <Field name="quoteEn" label="What they said (English)" error={errors.quoteEn}>
            <Textarea
              {...fieldAria("quoteEn", errors.quoteEn)}
              value={form.quoteEn}
              onChange={(event) => set("quoteEn", event.target.value)}
              rows={4}
              maxLength={1000}
            />
          </Field>
          <Field
            name="quoteHi"
            label="What they said (Hindi)"
            error={errors.quoteHi}
            hint="Optional."
          >
            <Textarea
              {...fieldAria("quoteHi", errors.quoteHi)}
              value={form.quoteHi}
              onChange={(event) => set("quoteHi", event.target.value)}
              rows={4}
              maxLength={1000}
              lang="hi"
            />
          </Field>
          <Field
            name="photoUrl"
            label="Photo (optional)"
            error={errors.photoUrl}
            hint="Ask the buyer first. Their initial is shown otherwise."
          >
            <ImageField
              id="photoUrl"
              value={form.photoUrl}
              onChange={(value) => set("photoUrl", value)}
              cloudinaryConfigured={cloudinaryConfigured}
              invalid={Boolean(errors.photoUrl)}
            />
          </Field>
        </>
      )}
    />
  );
}
