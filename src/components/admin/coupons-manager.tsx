"use client";

import { ContentManager } from "@/components/admin/content-manager";
import { Field, fieldAria } from "@/components/admin/field";
import { toIndiaDateTimeInput } from "@/components/admin/form-utils";
import { MoneyInput, rupeesToPaise } from "@/components/admin/money-input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatINR, paiseToInput } from "@/lib/money";
import { couponInputSchema } from "@/lib/validations/coupon";
import type { AdminCoupon } from "@/services/coupons";

interface CouponForm {
  code: string;
  note: string;
  kind: "PERCENT" | "FLAT";
  /** Percent as typed, or rupees for FLAT. */
  value: string;
  maxDiscount: string;
  minOrder: string;
  startsAt: string;
  endsAt: string;
  firstOrderOnly: boolean;
  usageLimit: string;
  perCustomerLimit: string;
  isActive: boolean;
}

const BLANK: CouponForm = {
  code: "",
  note: "",
  kind: "PERCENT",
  value: "",
  maxDiscount: "",
  minOrder: "",
  startsAt: "",
  endsAt: "",
  firstOrderOnly: false,
  usageLimit: "",
  perCustomerLimit: "1",
  isActive: true,
};

const whole = (text: string): number | null | undefined => {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
};

const rupees = (text: string): number | null | undefined =>
  text.trim() === "" ? null : (rupeesToPaise(text) ?? undefined);

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** "10% off, up to ₹1,000" / "₹500 off". */
function discountText(coupon: Pick<AdminCoupon, "kind" | "value" | "maxDiscount">): string {
  if (coupon.kind === "FLAT") return `${formatINR(coupon.value)} off`;
  return coupon.maxDiscount
    ? `${coupon.value}% off, up to ${formatINR(coupon.maxDiscount)}`
    : `${coupon.value}% off`;
}

function state(coupon: AdminCoupon): { tone: "success" | "warning" | "neutral"; label: string } {
  const now = Date.now();
  if (!coupon.isActive) return { tone: "neutral", label: "Off" };
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() <= now) {
    return { tone: "neutral", label: "Ended" };
  }
  if (coupon.usageLimit !== null && coupon.uses >= coupon.usageLimit) {
    return { tone: "neutral", label: "All used" };
  }
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) {
    return { tone: "warning", label: "Starts later" };
  }
  return { tone: "success", label: "Working" };
}

export function CouponsManager({ items }: { items: AdminCoupon[] }) {
  return (
    <ContentManager<AdminCoupon, CouponForm>
      endpoint="/api/admin/coupons"
      noun="coupon"
      items={items}
      sortable={false}
      isEnabled={(item) => item.isActive}
      enabledLabel="On"
      itemName={(item) => item.code}
      empty="No coupons yet. Add one for a festival, or a welcome discount on a first order."
      viewHref="/cart"
      note="Buyers type the code at checkout. Coupons never apply to paintings already on offer."
      deleteDescription={(item) =>
        item.uses > 0
          ? "This coupon was used in orders, so it cannot be deleted. Switch it off instead."
          : `Delete ${item.code}? Buyers can no longer use it.`
      }
      schema={couponInputSchema}
      blank={BLANK}
      toForm={(item) => ({
        code: item.code,
        note: item.note ?? "",
        kind: item.kind,
        value: item.kind === "FLAT" ? paiseToInput(item.value) : String(item.value),
        maxDiscount: item.maxDiscount === null ? "" : paiseToInput(item.maxDiscount),
        minOrder: item.minOrder === null ? "" : paiseToInput(item.minOrder),
        startsAt: toIndiaDateTimeInput(item.startsAt),
        endsAt: toIndiaDateTimeInput(item.endsAt),
        firstOrderOnly: item.firstOrderOnly,
        usageLimit: item.usageLimit === null ? "" : String(item.usageLimit),
        perCustomerLimit: item.perCustomerLimit === null ? "" : String(item.perCustomerLimit),
        isActive: item.isActive,
      })}
      toPayload={(form) => ({
        code: form.code,
        note: form.note,
        kind: form.kind,
        value: form.kind === "FLAT" ? rupees(form.value) : whole(form.value),
        maxDiscount: form.kind === "PERCENT" ? rupees(form.maxDiscount) : null,
        minOrder: rupees(form.minOrder),
        startsAt: form.startsAt,
        endsAt: form.endsAt,
        firstOrderOnly: form.firstOrderOnly,
        usageLimit: whole(form.usageLimit),
        perCustomerLimit: whole(form.perCustomerLimit),
        isActive: form.isActive,
      })}
      summary={(item) => {
        const status = state(item);
        return (
          <div className="space-y-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-semibold tracking-wide">{item.code}</span>
              <Badge tone={status.tone}>{status.label}</Badge>
            </p>
            <p className="text-sm">
              {discountText(item)}
              {item.minOrder ? ` · on orders from ${formatINR(item.minOrder)}` : ""}
              {item.firstOrderOnly ? " · first order only" : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              Used {item.uses}
              {item.usageLimit !== null ? ` of ${item.usageLimit}` : ""} times
              {item.perCustomerLimit !== null ? ` · ${item.perCustomerLimit} per customer` : ""}
              {item.startsAt ? ` · from ${dateLabel(item.startsAt)}` : ""}
              {item.endsAt ? ` · until ${dateLabel(item.endsAt)}` : ""}
              {item.note ? ` · ${item.note}` : ""}
            </p>
          </div>
        );
      }}
      fields={({ form, set, errors }) => (
        <>
          <Field
            name="code"
            label="Code"
            error={errors.code}
            hint="What buyers type, e.g. DIWALI10 or WELCOME10. Letters, numbers and dashes."
          >
            <Input
              {...fieldAria("code", errors.code)}
              value={form.code}
              onChange={(event) => set("code", event.target.value.toUpperCase())}
              maxLength={30}
              autoCapitalize="characters"
              className="font-mono"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="kind" label="Discount type" error={errors.kind}>
              <Select
                {...fieldAria("kind", errors.kind)}
                value={form.kind}
                onChange={(event) => set("kind", event.target.value as CouponForm["kind"])}
              >
                <option value="PERCENT">Percent off (%)</option>
                <option value="FLAT">Rupees off (₹)</option>
              </Select>
            </Field>
            <Field
              name="value"
              label={form.kind === "PERCENT" ? "Percent off" : "Rupees off (₹)"}
              error={errors.value}
              hint={form.kind === "PERCENT" ? "1 to 90." : undefined}
            >
              {form.kind === "PERCENT" ? (
                <Input
                  {...fieldAria("value", errors.value)}
                  value={form.value}
                  onChange={(event) => set("value", event.target.value)}
                  inputMode="numeric"
                  placeholder="10"
                />
              ) : (
                <MoneyInput
                  {...fieldAria("value", errors.value)}
                  value={form.value}
                  onChange={(event) => set("value", event.target.value)}
                  placeholder="500"
                />
              )}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {form.kind === "PERCENT" ? (
              <Field
                name="maxDiscount"
                label="Maximum discount (₹, optional)"
                error={errors.maxDiscount}
                hint="e.g. 10% but never more than ₹2,000."
              >
                <MoneyInput
                  {...fieldAria("maxDiscount", errors.maxDiscount)}
                  value={form.maxDiscount}
                  onChange={(event) => set("maxDiscount", event.target.value)}
                />
              </Field>
            ) : null}
            <Field
              name="minOrder"
              label="Minimum order (₹, optional)"
              error={errors.minOrder}
              hint="Counts the paintings the coupon applies to."
            >
              <MoneyInput
                {...fieldAria("minOrder", errors.minOrder)}
                value={form.minOrder}
                onChange={(event) => set("minOrder", event.target.value)}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="startsAt" label="Works from (optional)" error={errors.startsAt}>
              <Input
                {...fieldAria("startsAt", errors.startsAt)}
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => set("startsAt", event.target.value)}
              />
            </Field>
            <Field name="endsAt" label="Works until (optional)" error={errors.endsAt}>
              <Input
                {...fieldAria("endsAt", errors.endsAt)}
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) => set("endsAt", event.target.value)}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name="usageLimit"
              label="Total uses (optional)"
              error={errors.usageLimit}
              hint="e.g. 50 for the first 50 orders. Empty = no limit."
            >
              <Input
                {...fieldAria("usageLimit", errors.usageLimit)}
                value={form.usageLimit}
                onChange={(event) => set("usageLimit", event.target.value)}
                inputMode="numeric"
              />
            </Field>
            <Field
              name="perCustomerLimit"
              label="Uses per customer"
              error={errors.perCustomerLimit}
              hint="Usually 1. Empty = no limit."
            >
              <Input
                {...fieldAria("perCustomerLimit", errors.perCustomerLimit)}
                value={form.perCustomerLimit}
                onChange={(event) => set("perCustomerLimit", event.target.value)}
                inputMode="numeric"
              />
            </Field>
          </div>
          <Checkbox
            label="Only for a customer's first order"
            checked={form.firstOrderOnly}
            onChange={(event) => set("firstOrderOnly", event.target.checked)}
          />
          <Field
            name="note"
            label="Note for yourself (optional)"
            error={errors.note}
            hint="Not shown to buyers, e.g. “Diwali 2026 Instagram post”."
          >
            <Input
              {...fieldAria("note", errors.note)}
              value={form.note}
              onChange={(event) => set("note", event.target.value)}
              maxLength={200}
            />
          </Field>
        </>
      )}
    />
  );
}
