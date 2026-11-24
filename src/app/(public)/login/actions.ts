"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/modules/auth/demo-accounts";
import { ROLES, ROLE_HOME, areaForPath, canAccessArea, type Role } from "@/modules/auth/roles";
import { loginSchema } from "@/modules/auth/schemas";
import { verifyCredentials } from "@/modules/auth/service";

export type LoginState = { error?: string; email?: string };

const INVALID = "Adresse e-mail ou mot de passe incorrect.";

function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as string[]).includes(value);
}

/** Only same-site paths inside the user's own space are honoured. */
function destinationFor(role: Role, callbackUrl: FormDataEntryValue | null): string {
  if (
    typeof callbackUrl === "string" &&
    callbackUrl.startsWith("/") &&
    !callbackUrl.startsWith("//")
  ) {
    const area = areaForPath(new URL(callbackUrl, "http://local").pathname);
    if (area && canAccessArea(role, area)) return callbackUrl;
  }
  return ROLE_HOME[role];
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const demoRole = formData.get("demo");
  const raw = isRole(demoRole)
    ? { email: DEMO_ACCOUNTS[demoRole].email, password: DEMO_PASSWORD }
    : { email: formData.get("email"), password: formData.get("password") };

  const failed = { error: INVALID, email: typeof raw.email === "string" ? raw.email : "" };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return failed;

  const user = await verifyCredentials(parsed.data.email, parsed.data.password);
  if (!user) return failed;

  try {
    await signIn("credentials", {
      ...parsed.data,
      redirectTo: destinationFor(user.role, formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) return failed;
    throw error; // NEXT_REDIRECT must propagate
  }
  return {};
}
