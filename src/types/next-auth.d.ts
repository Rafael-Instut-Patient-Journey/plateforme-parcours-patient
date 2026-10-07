import type { DefaultSession } from "next-auth";
import type { Role } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    role: Role;
    patientId?: string | null;
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      patientId: string | null;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role: Role;
    patientId?: string | null;
  }
}
