import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { recordAudit } from "@/modules/audit/service";
import { loginSchema } from "@/modules/auth/schemas";
import { verifyCredentials } from "@/modules/auth/service";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Adresse e-mail", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await verifyCredentials(parsed.data.email, parsed.data.password);
        if (user) await recordAudit(user, "LOGIN", "User", user.id);
        return user;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.patientId = user.patientId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = token.role;
      session.user.patientId = token.patientId ?? null;
      return session;
    },
  },
});
