import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_PASSWORD } from "@/modules/auth/demo-accounts";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { callbackUrl } = await searchParams;

  return (
    <main id="contenu" className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <Link href="/" className="text-muted-foreground text-sm font-medium hover:underline">
            Institut Rafaël · Institut Hartmann
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Connexion</h1>
          <p className="text-muted-foreground text-sm">
            Accédez à votre espace de parcours patient.
          </p>
        </div>

        <div className="bg-card rounded-xl border p-6 shadow-xs">
          <LoginForm callbackUrl={typeof callbackUrl === "string" ? callbackUrl : undefined} />
        </div>

        <p className="text-muted-foreground text-center text-xs">
          Comptes de démonstration, usage local uniquement. Mot de passe commun :{" "}
          <code className="bg-muted rounded px-1 py-0.5 font-mono">{DEMO_PASSWORD}</code>
        </p>
      </div>
    </main>
  );
}
