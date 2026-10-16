"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { applyFieldErrors, useErrorText } from "@/components/forms/use-error-text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormAlert } from "@/components/ui/form-alert";
import { describedBy, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { apiRequest, type ApiErrorInfo } from "@/lib/client-api";
import { COUNTRY_CODES, countryName } from "@/lib/countries";
import { INDIA_STATES } from "@/lib/india-states";
import {
  addressSchema,
  type AddressFormValues,
  type AddressInput,
} from "@/lib/validations/address";
import type { SavedAddress } from "@/services/addresses";

interface AddressFormProps {
  /** Present when editing. */
  address?: SavedAddress;
  /** True for the first address (it becomes the default anyway). */
  first: boolean;
  onSaved: (address: SavedAddress) => void;
  onCancel: () => void;
}

const EMPTY: AddressFormValues = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  country: "IN",
};

export function AddressForm({ address, first, onSaved, onCancel }: AddressFormProps) {
  const t = useTranslations("account");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const { text, apiError } = useErrorText();
  const [formError, setFormError] = useState<string | null>(null);
  const [makeDefault, setMakeDefault] = useState(address?.isDefault ?? first);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues, unknown, AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: address ? { ...address, line2: address.line2 ?? "" } : EMPTY,
  });
  const inIndia = watch("country") === "IN";
  const countries = useMemo(
    () => COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) })),
    [locale],
  );

  async function onSubmit(values: AddressInput) {
    setFormError(null);
    const result = address
      ? await apiRequest<SavedAddress>(`/api/account/addresses/${address.id}`, "PATCH", {
          address: values,
          ...(makeDefault && !address.isDefault ? { isDefault: true } : {}),
        })
      : await apiRequest<SavedAddress>("/api/account/addresses", "POST", {
          address: values,
          isDefault: makeDefault,
        });
    if (!result.ok) {
      // Field paths come back as "address.city"; the form fields are "city".
      const fields = Object.fromEntries(
        Object.entries(result.error.fields ?? {}).map(([key, value]) => [
          key.replace(/^address\./, ""),
          value,
        ]),
      );
      const error: ApiErrorInfo = { ...result.error, fields };
      applyFieldErrors(setError, error);
      return setFormError(apiError(error));
    }
    onSaved(result.data);
  }

  const e = {
    fullName: text(errors.fullName?.message),
    phone: text(errors.phone?.message),
    line1: text(errors.line1?.message),
    line2: text(errors.line2?.message),
    city: text(errors.city?.message),
    state: text(errors.state?.message),
    pincode: text(errors.pincode?.message),
    country: text(errors.country?.message),
  };
  const input = (name: keyof typeof e) => ({
    id: `address-${name}`,
    "aria-invalid": Boolean(e[name]),
    "aria-describedby": describedBy(`address-${name}`, e[name]),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <FormField id="address-country" label={t("country")} error={e.country}>
        <Select {...input("country")} autoComplete="country" {...register("country")}>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField id="address-fullName" label={t("fullName")} error={e.fullName}>
        <Input {...input("fullName")} autoComplete="name" {...register("fullName")} />
      </FormField>
      <FormField id="address-phone" label={tAuth("phone")} error={e.phone}>
        <Input
          {...input("phone")}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          {...register("phone")}
        />
      </FormField>
      <FormField id="address-line1" label={t("line1")} error={e.line1}>
        <Input {...input("line1")} autoComplete="address-line1" {...register("line1")} />
      </FormField>
      <FormField id="address-line2" label={t("line2")} error={e.line2}>
        <Input {...input("line2")} autoComplete="address-line2" {...register("line2")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="address-city" label={t("city")} error={e.city}>
          <Input {...input("city")} autoComplete="address-level2" {...register("city")} />
        </FormField>
        <FormField
          id="address-pincode"
          label={inIndia ? t("pincode") : t("postalCode")}
          error={e.pincode}
        >
          <Input
            {...input("pincode")}
            autoComplete="postal-code"
            inputMode={inIndia ? "numeric" : "text"}
            {...register("pincode")}
          />
        </FormField>
      </div>
      <FormField id="address-state" label={inIndia ? t("state") : t("stateRegion")} error={e.state}>
        {inIndia ? (
          <Select {...input("state")} autoComplete="address-level1" {...register("state")}>
            <option value="">{t("chooseState")}</option>
            {INDIA_STATES.map((state) => (
              <option key={state.code} value={state.name}>
                {state.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input {...input("state")} autoComplete="address-level1" {...register("state")} />
        )}
      </FormField>

      {!first && !address?.isDefault ? (
        <Checkbox
          label={t("setDefault")}
          checked={makeDefault}
          onChange={(event) => setMakeDefault(event.target.checked)}
        />
      ) : null}

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
