import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/modules/auth/session";
import { ROLE_HOME } from "@/modules/auth/roles";

export const metadata: Metadata = { title: "Accès refusé" };

export default async function AccessDeniedPage() {
  const user = await getCurrentUser();

  return (
    <main id="contenu" className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="max-w-md space-y-4 text-center">
        <ShieldAlert className="text-destructive mx-auto size-10" aria-hidden />
        <h1 className="text-2xl font-semibold">Accès refusé</h1>
        <p className="text-muted-foreground">
          Votre profil ne permet pas d&apos;accéder à cette page. Si vous pensez qu&apos;il
          s&apos;agit d&apos;une erreur, contactez le secrétariat.
        </p>
        <Button asChild size="lg">
          <Link href={user ? ROLE_HOME[user.role] : "/login"}>
            {user ? "Revenir à mon espace" : "Se connecter"}
          </Link>
        </Button>
      </div>
    </main>
  );
}
