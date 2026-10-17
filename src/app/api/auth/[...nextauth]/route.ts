import NextAuth from "next-auth";
import { getAuthOptions } from "@/lib/auth";

// NextAuth handles /api/auth/* (signin, callback, session, csrf, signout) including its own CSRF.
// Static siblings (register, forgot-password, reset-password) take precedence over this catch-all.
type RouteContext = { params: Promise<{ nextauth: string[] }> };

async function handler(request: Request, context: RouteContext) {
  const params = await context.params;
  return NextAuth(request as never, { params } as never, getAuthOptions());
}

export { handler as GET, handler as POST };
