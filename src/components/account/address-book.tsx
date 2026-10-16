"use client";

import { Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { AddressForm } from "@/components/account/address-form";
import { useErrorText } from "@/components/forms/use-error-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { apiRequest } from "@/lib/client-api";
import { countryName } from "@/lib/countries";
import type { SavedAddress } from "@/services/addresses";

const MAX_ADDRESSES = 10;

type Editing = { mode: "add" } | { mode: "edit"; address: SavedAddress } | null;

/** Saved addresses: add, edit, delete (with confirmation) and choose the default. */
export function AddressBook({ initial }: { initial: SavedAddress[] }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const { apiError } = useErrorText();
  const [addresses, setAddresses] = useState(initial);
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<SavedAddress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const result = await apiRequest<SavedAddress[]>("/api/account/addresses", "GET");
    if (result.ok) setAddresses(result.data);
  }

  async function makeDefault(address: SavedAddress) {
    setBusy(true);
    setError(null);
    const result = await apiRequest(`/api/account/addresses/${address.id}`, "PATCH", {
      isDefault: true,
    });
    if (!result.ok) setError(apiError(result.error));
    await reload();
    setBusy(false);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setError(null);
    const result = await apiRequest(`/api/account/addresses/${deleting.id}`, "DELETE");
    if (!result.ok) setError(apiError(result.error));
    setDeleting(null);
    await reload();
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}

      {addresses.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-6 text-center text-muted-foreground">
          {t("noAddresses")}
        </p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="flex flex-col rounded-card border border-border p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{address.fullName}</p>
                {address.isDefault ? <Badge tone="success">{t("default")}</Badge> : null}
              </div>
              <address className="mt-1 flex-1 text-sm not-italic leading-relaxed text-muted-foreground">
                {address.line1}
                {address.line2 ? <>, {address.line2}</> : null}
                <br />
                {address.city}, {address.state} {address.pincode}
                <br />
                {countryName(address.country, locale)} · {address.phone}
              </address>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing({ mode: "edit", address })}
                >
                  {t("edit")}
                </Button>
                {!address.isDefault ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void makeDefault(address)}
                  >
                    {t("makeDefault")}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setDeleting(address)}
                >
                  {t("delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {addresses.length < MAX_ADDRESSES ? (
        <Button variant="outline" onClick={() => setEditing({ mode: "add" })}>
          <Plus className="size-4" strokeWidth={1.5} aria-hidden />
          {t("addAddress")}
        </Button>
      ) : null}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogTitle className="font-heading text-2xl">
            {editing?.mode === "edit" ? t("editAddress") : t("addAddress")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("addressesTitle")}</DialogDescription>
          {editing ? (
            <AddressForm
              address={editing.mode === "edit" ? editing.address : undefined}
              first={addresses.length === 0}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                void reload();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogTitle className="font-heading text-xl">{t("deleteConfirmTitle")}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {deleting ? `${deleting.fullName}, ${deleting.line1}, ${deleting.city}. ` : null}
            {t("deleteConfirmText")}
          </DialogDescription>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              {t("cancel")}
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => void confirmDelete()}>
              {t("delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
