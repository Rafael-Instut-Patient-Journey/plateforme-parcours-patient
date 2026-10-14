import Link from "next/link";
import { ClipboardList, HeartPulse, LogIn, Stethoscope } from "lucide-react";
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
    <main
      id="contenu"
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-10 px-4 py-12"
    >
      <header className="space-y-3 text-center">
        <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Institut Rafaël · Institut Hartmann
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Plateforme de parcours patient
        </h1>
        <p className="text-muted-foreground mx-auto max-w-xl">
          Un espace commun pour accompagner chaque patient, de l&apos;accueil au suivi.
        </p>
      </header>

      <div className="flex justify-center">
        <Button asChild size="lg">
          <Link href="/login">
            <LogIn aria-hidden />
            Se connecter
          </Link>
        </Button>
      </div>

      <ul className="grid gap-4 sm:grid-cols-3">
        {spaces.map(({ icon: Icon, title, text }) => (
          <li key={title} className="bg-card rounded-xl border p-5 shadow-xs">
            <Icon className="text-primary mb-3 size-6" aria-hidden />
            <h2 className="font-medium">{title}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
