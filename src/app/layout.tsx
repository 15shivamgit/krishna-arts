import type { ReactNode } from "react";

// The real root layouts are app/[locale]/layout.tsx (storefront) and, from Phase 3,
// app/admin/layout.tsx. This pass-through lets app/not-found.tsx exist for paths outside them.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
