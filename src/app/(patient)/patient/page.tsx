import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  CalendarClock,
  CalendarX2,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  ClipboardList,
  Stethoscope,
} from "lucide-react";
import roomPhoto from "@/assets/photos/salle-activite-institut-rafael.jpg";
import { EmptyState } from "@/components/empty-state";
import { splitAppointments } from "@/components/patients/appointment-history";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isSameDay } from "@/lib/dates";
import { capitalize, formatDayLong, formatTime } from "@/lib/format";
import { listPatientAppointments } from "@/modules/appointments/service";
import { ownPatientId } from "@/modules/auth/guards";
import { requireRole } from "@/modules/auth/session";
import { getOwnPatient } from "@/modules/patients/service";
import { listOwnAssignments } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Accueil" };

export default async function PatientHomePage() {
  const user = await requireRole("PATIENT");
  const [patient, appointments, assignments] = await Promise.all([
    getOwnPatient(user),
    listPatientAppointments(user, ownPatientId(user)),
    listOwnAssignments(user),
  ]);
  const next = splitAppointments(appointments).upcoming[0];
  const pending = assignments.filter((a) => a.status === "PENDING");

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-2xl shadow-sm">
        {/* Decorative: the Institut Rafaël activity room, under a navy veil. */}
        <Image
          src={roomPhoto}
          alt=""
          fill
          sizes="(min-width: 768px) 720px, 100vw"
          placeholder="blur"
          loading="eager"
          className="-z-20 object-cover object-[center_65%]"
        />
        <div
          aria-hidden
          className="from-brand-navy/90 via-brand-navy/80 to-brand-navy/45 absolute inset-0 -z-10 bg-linear-to-r via-60%"
        />
        <div className="text-brand-navy-foreground space-y-1 px-5 py-8 sm:px-7 sm:py-10">
          <h1 className="text-2xl font-semibold tracking-tight">Bonjour {patient.firstName}</h1>
          <p className="text-white">Bienvenue dans votre espace.</p>
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="text-primary size-5" aria-hidden />
            Prochain rendez-vous
          </CardTitle>
        </CardHeader>
        <CardContent>
          {next ? (
            <div className="space-y-1">
              <p className="text-lg font-semibold">
                {isSameDay(next.startsAt, new Date())
                  ? "Aujourd'hui"
                  : capitalize(formatDayLong(next.startsAt))}{" "}
                à {formatTime(next.startsAt)}
              </p>
              <p className="text-muted-foreground flex items-center gap-1.5">
                <Stethoscope className="size-4" aria-hidden />
                {next.doctor.name} · {next.motive}
              </p>
              {next.status === "ARRIVED" ? (
                <p className="bg-success-soft text-success mt-2 rounded-lg px-3 py-2 text-sm">
                  Votre arrivée a bien été enregistrée. Le médecin viendra vous chercher dans
                  quelques instants.
                </p>
              ) : null}
            </div>
          ) : (
            <EmptyState
              compact
              icon={CalendarX2}
              title="Aucun rendez-vous à venir"
              description="Pour prendre rendez-vous, contactez le secrétariat de votre institut."
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="text-primary size-5" aria-hidden />
            Questionnaires à remplir
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <EmptyState
              compact
              icon={CircleCheck}
              title="Aucun questionnaire en attente"
              description="Merci pour votre participation."
            />
          ) : (
            <ul className="space-y-2">
              {pending.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/patient/questionnaires/${a.id}`}
                    className="bg-secondary/60 hover:bg-secondary flex min-h-14 items-center gap-3 rounded-xl px-4 py-3"
                  >
                    <span className="flex-1">
                      <span className="block font-medium">{a.questionnaire.title}</span>
                      <span className="text-muted-foreground text-sm">
                        {a.hasDraft ? "Reprendre votre saisie" : "Environ 2 minutes"}
                      </span>
                    </span>
                    <ChevronRight className="text-muted-foreground size-5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <nav aria-label="Accès rapides" className="grid gap-2 sm:grid-cols-2">
        <Button asChild variant="outline" size="lg" className="w-full justify-start">
          <Link href="/patient/suivi">
            <Activity className="text-primary" aria-hidden />
            Voir mon suivi
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg" className="w-full justify-start">
          <Link href="/patient/faq">
            <CircleHelp className="text-primary" aria-hidden />
            Questions fréquentes
          </Link>
        </Button>
      </nav>
    </div>
  );
}
