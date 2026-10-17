/**
 * Whether the session cookie uses the `__Secure-` name. NextAuth decides this from NEXTAUTH_URL, so
 * the check must too: behind a TLS-terminating proxy the app itself sees plain `http:` requests.
 */
export function isSecureRequest(requestProtocol: string): boolean {
  const configured = process.env.NEXTAUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return configured.startsWith("https://") || requestProtocol === "https:";
}
