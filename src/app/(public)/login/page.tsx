import type { Metadata } from "next";
import Image from "next/image";
import { Activity, Armchair, ShieldCheck } from "lucide-react";
import roomPhoto from "@/assets/photos/salle-activite-institut-rafael.jpg";
import { Logo } from "@/components/brand/logo";
import { DEMO_PASSWORD } from "@/modules/auth/demo-accounts";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

const HIGHLIGHTS = [
  { icon: Armchair, text: "Accueil et salle d'attente en direct" },
  { icon: Activity, text: "Suivi, questionnaires et expérience patient" },
  { icon: ShieldCheck, text: "Accès selon votre profil, consultations tracées" },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { callbackUrl } = await searchParams;

  return (
    <main id="contenu" className="relative isolate flex flex-1 items-center overflow-hidden">
      {/* Decorative background: the Institut Rafaël activity room, under a navy veil. */}
      <Image
        src={roomPhoto}
        alt=""
        fill
        sizes="100vw"
        placeholder="blur"
        loading="eager"
        fetchPriority="high"
        className="-z-20 object-cover"
      />
      <div
        aria-hidden
        className="from-brand-navy/70 to-brand-navy/90 absolute inset-0 -z-10 bg-linear-to-b md:hidden"
      />
      <div
        aria-hidden
        className="from-brand-navy/95 via-brand-navy/85 to-brand-navy/30 absolute inset-0 -z-10 hidden bg-linear-to-r via-50% md:block"
      />

      <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-8 sm:py-12 md:grid-cols-[minmax(0,1fr)_22rem] md:gap-10 md:px-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16 lg:py-16">
        <div className="text-brand-navy-foreground space-y-8">
          <div className="inline-flex items-center gap-3">
            <Logo variant="white" px={64} className="size-12 lg:size-16" />
            <span className="leading-tight">
              <span className="block text-lg font-semibold lg:text-xl">Institut Rafaël</span>
              <span className="block text-sm text-white/80">Institut Hartmann</span>
            </span>
          </div>
          <div className="hidden space-y-6 md:block">
            <p className="max-w-lg text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl">
              Accompagner chaque patient, de l&apos;accueil au suivi.
            </p>
            <ul className="space-y-3">
              {HIGHLIGHTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-white/90">
                  <span className="flex size-9 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-2xl ring-1 ring-black/5 sm:p-8">
          <div className="mb-6 space-y-1">
            <h1 className="text-brand-navy text-2xl font-semibold tracking-tight">Connexion</h1>
            <p className="text-muted-foreground text-sm">
              Accédez à votre espace de parcours patient.
            </p>
          </div>
          <LoginForm callbackUrl={typeof callbackUrl === "string" ? callbackUrl : undefined} />
          <p className="text-muted-foreground mt-6 border-t pt-4 text-center text-xs">
            Comptes de démonstration, usage local uniquement. Mot de passe commun :{" "}
            <code className="bg-muted rounded px-1 py-0.5 font-mono">{DEMO_PASSWORD}</code>
          </p>
        </div>
      </div>
    </main>
  );
}
