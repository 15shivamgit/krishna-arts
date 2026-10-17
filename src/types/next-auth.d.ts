import type { Role } from "@/generated/prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    /** passwordChangedAt at issue (epoch ms, 0 = never). */
    pca: number;
    /** Epoch ms of the last database check. */
    chk: number;
    /** Epoch ms of the original login (absolute admin session limit). */
    loginAt: number;
    invalid?: boolean;
  }
}
