"use client";

import { ContentManager } from "@/components/admin/content-manager";
import { Field, fieldAria } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { StatusBadge } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { testimonialInputSchema } from "@/lib/validations/content";
import type { AdminTestimonial } from "@/services/testimonials";

interface TestimonialForm {
  name: string;
  city: string;
  quoteEn: string;
  quoteHi: string;
  photoUrl: string;
  homePhotoUrl: string;
  /** "" = no stars, else "1" to "5". */
  rating: string;
  isPublished: boolean;
}

const BLANK: TestimonialForm = {
  name: "",
  city: "",
  quoteEn: "",
  quoteHi: "",
  photoUrl: "",
  homePhotoUrl: "",
  rating: "",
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
        homePhotoUrl: item.homePhotoUrl ?? "",
        rating: item.rating ? String(item.rating) : "",
        isPublished: item.isPublished,
      })}
      toPayload={(form) => ({ ...form, rating: form.rating ? Number(form.rating) : null })}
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
            {item.rating || item.homePhotoUrl ? (
              <p className="text-xs text-muted-foreground">
                {item.rating ? `${"★".repeat(item.rating)} ${item.rating}/5` : null}
                {item.rating && item.homePhotoUrl ? " · " : null}
                {item.homePhotoUrl ? "Photo of the painting at home" : null}
              </p>
            ) : null}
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
          <Field
            name="homePhotoUrl"
            label="Photo of the painting in their home (optional)"
            error={errors.homePhotoUrl}
            hint={`Shown large on the home page under "In our buyers' homes". Ask the buyer first.`}
          >
            <ImageField
              id="homePhotoUrl"
              value={form.homePhotoUrl}
              onChange={(value) => set("homePhotoUrl", value)}
              cloudinaryConfigured={cloudinaryConfigured}
              invalid={Boolean(errors.homePhotoUrl)}
            />
          </Field>
          <Field name="rating" label="Stars (optional)" error={errors.rating}>
            <Select
              {...fieldAria("rating", errors.rating)}
              value={form.rating}
              onChange={(event) => set("rating", event.target.value)}
              className="sm:max-w-xs"
            >
              <option value="">No stars</option>
              {[5, 4, 3, 2, 1].map((stars) => (
                <option key={stars} value={String(stars)}>
                  {"★".repeat(stars)} {stars} of 5
                </option>
              ))}
            </Select>
          </Field>
        </>
      )}
    />
  );
}
