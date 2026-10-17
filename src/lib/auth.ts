import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { claimsForNewSession, refreshClaims, type AuthClaims } from "@/lib/auth-token";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { authenticateCredentials } from "@/services/auth";

// NextAuth v4: email + password only, JWT sessions carrying id, role and passwordChangedAt
// (DECISIONS.md, Kratavo ADR-004/019/021). No database adapter is needed without OAuth.
// Built lazily so importing this module never needs the environment.

export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

function clientIp(headers: Record<string, unknown> | undefined): string {
  return clientIpFromHeaders({
    get: (name) => {
      const value = headers?.[name];
      return typeof value === "string" ? value : null;
    },
  });
}

async function loadUser(userId: string) {
  return getPrisma().user.findUnique({
    where: { id: userId },
    select: { name: true, role: true, isActive: true, passwordChangedAt: true },
  });
}

let cached: NextAuthOptions | undefined;

export function getAuthOptions(): NextAuthOptions {
  if (cached) return cached;
  const env = getEnv();

  // NextAuth v4 reads NEXTAUTH_URL from the process environment for callback URLs.
  process.env.NEXTAUTH_URL ??= env.NEXTAUTH_URL ?? env.NEXT_PUBLIC_SITE_URL;

  cached = {
    providers: [
      CredentialsProvider({
        name: "Email and password",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials, request) {
          const parsed = loginSchema.safeParse({
            email: credentials?.email,
            password: credentials?.password,
          });
          if (!parsed.success) return null;
          try {
            const user = await authenticateCredentials(
              parsed.data.email,
              parsed.data.password,
              clientIp(request.headers as Record<string, unknown> | undefined),
            );
            return user ? { id: user.id, email: user.email, name: user.name } : null;
          } catch (error) {
            // Reaches the client as `error=RATE_LIMITED`; everything else stays generic.
            if (error instanceof AppError && error.code === "RATE_LIMITED")
              throw new Error("RATE_LIMITED");
            throw error;
          }
        },
      }),
    ],
    secret: env.AUTH_SECRET,
    session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
    pages: { signIn: "/login", error: "/login" },
    logger: {
      // Never log provider metadata (it can contain credentials).
      error: (code) => console.error(`[auth] ${code}`),
      warn: (code) => console.warn(`[auth] ${code}`),
      debug: () => undefined,
    },
    callbacks: {
      async jwt({ token, user }) {
        const now = Date.now();
        // First request after sign-in: claims come from the database row.
        if (user) {
          const row = await getPrisma().user.findUnique({
            where: { id: user.id },
            select: { id: true, name: true, role: true, isActive: true, passwordChangedAt: true },
          });
          if (!row || !row.isActive) return { ...token, invalid: true };
          await getPrisma().user.update({
            where: { id: row.id },
            data: { lastLoginAt: new Date(now) },
          });
          return { ...token, ...claimsForNewSession(row, now), invalid: undefined };
        }
        if (!token.id) return { ...token, invalid: true };
        const refreshed = await refreshClaims(token as unknown as AuthClaims, loadUser, now);
        return { ...token, ...refreshed };
      },

      async session({ session, token }) {
        if (token.invalid || !token.id) {
          // No user: getCurrentUser() treats this as signed out.
          return { expires: session.expires } as typeof session;
        }
        session.user = {
          ...session.user,
          id: token.id,
          role: token.role,
          name: token.name ?? null,
        };
        return session;
      },
    },
  };
  return cached;
}
