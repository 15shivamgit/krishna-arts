/** wa.me link with a prefilled message, or null when no real number is set (05-integrations.md). */
export function whatsappHref(number: string | null | undefined, message: string): string | null {
  const digits = number?.replace(/\D/g, "") ?? "";
  return digits.length >= 10 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}
