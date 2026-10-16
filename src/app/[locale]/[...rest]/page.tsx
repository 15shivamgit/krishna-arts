import { notFound } from "next/navigation";

// Unknown storefront paths render the localized not-found page inside the store layout.
export default function CatchAll() {
  notFound();
}
