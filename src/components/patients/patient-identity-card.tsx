import { CalendarDays, HeartHandshake, Mail, Phone, Route } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ageFrom, formatBirthDate } from "@/lib/format";
import { INSTITUTE_LABELS } from "@/lib/labels";
import type { PatientDetail } from "@/modules/patients/service";

export function PatientIdentityCard({ patient }: { patient: PatientDetail }) {
  const rows = [
    {
      icon: CalendarDays,
      label: "Date de naissance",
      value: `${formatBirthDate(patient.birthDate)} (${ageFrom(patient.birthDate)} ans)`,
    },
    { icon: Phone, label: "Téléphone", value: patient.phone },
    { icon: Mail, label: "E-mail", value: patient.email },
    {
      icon: Route,
      label: "Coordinatrice référente",
      value: patient.coordinator?.name ?? "À désigner",
    },
    {
      icon: HeartHandshake,
      label: "Proche à prévenir",
      value: patient.emergencyContactName
        ? [
            patient.emergencyContactName,
            patient.emergencyContactRelation ? `(${patient.emergencyContactRelation})` : null,
            patient.emergencyContactPhone,
          ]
            .filter(Boolean)
            .join(" ")
        : "Non renseigné",
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Identité</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 text-sm">
          <div>
            <dt className="text-muted-foreground text-xs">Institut</dt>
            <dd className="font-medium">{INSTITUTE_LABELS[patient.institute]}</dd>
          </div>
          {rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-2.5">
              <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="min-w-0">
                <dt className="text-muted-foreground text-xs">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
