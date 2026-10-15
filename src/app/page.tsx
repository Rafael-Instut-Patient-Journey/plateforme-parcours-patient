import Image from "next/image";
import Link from "next/link";
import { ClipboardList, HeartPulse, LogIn, Stethoscope } from "lucide-react";
import receptionPhoto from "@/assets/photos/accueil-institut-rafael.jpg";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

const spaces = [
  {
    icon: HeartPulse,
    title: "Espace patient",
    text: "Vos rendez-vous, votre suivi, vos questionnaires et la FAQ.",
  },
  {
    icon: Stethoscope,
    title: "Espace médecin",
    text: "Patients du jour, salle d'attente en direct, fiches et mesures de suivi.",
  },
  {
    icon: ClipboardList,
    title: "Secrétariat",
    text: "Accueil, agenda, questionnaires, expérience patient et administration.",
  },
];

export default function HomePage() {
  return (
    <main id="contenu" className="flex flex-1 flex-col">
      <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-12 md:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Logo px={56} className="size-14" />
            <div className="leading-tight">
              <p className="text-brand-navy text-lg font-semibold">Institut Rafaël</p>
              <p className="text-muted-foreground text-sm">Institut Hartmann</p>
            </div>
          </div>
          <h1 className="text-brand-navy text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Plateforme de parcours patient
          </h1>
          <p className="text-muted-foreground max-w-md text-lg">
            Un espace commun pour accompagner chaque patient, de l&apos;accueil au suivi.
          </p>
          <Button asChild size="lg">
            <Link href="/login">
              <LogIn aria-hidden />
              Se connecter
            </Link>
          </Button>
        </div>

        <div className="relative mx-auto w-full max-w-[547px]">
          <div
            aria-hidden
            className="bg-secondary absolute inset-0 translate-x-4 translate-y-4 rounded-2xl"
          />
          <Image
            src={receptionPhoto}
            alt="Le comptoir d'accueil de l'Institut Rafaël"
            sizes="(min-width: 768px) 547px, 100vw"
            placeholder="blur"
            loading="eager"
            fetchPriority="high"
            className="relative aspect-3/2 w-full rounded-2xl object-cover shadow-xl"
          />
        </div>
      </section>

      <section aria-label="Les trois espaces" className="bg-card border-t">
        <ul className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-10 sm:grid-cols-3 lg:px-8">
          {spaces.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 rounded-xl p-2">
              <span className="bg-secondary text-primary flex size-11 shrink-0 items-center justify-center rounded-full">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-medium">{title}</h2>
                <p className="text-muted-foreground mt-1 text-sm">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
