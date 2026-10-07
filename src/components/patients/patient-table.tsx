import Link from "next/link";
import { Users } from "lucide-react";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ageFrom, formatBirthDate } from "@/lib/format";
import type { PatientListItem } from "@/modules/patients/service";

export function PatientTable({
  patients,
  basePath,
  showDoctor = true,
}: {
  patients: PatientListItem[];
  basePath: string;
  showDoctor?: boolean;
}) {
  if (patients.length === 0) {
    return (
      <div className="bg-card flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center">
        <Users className="text-muted-foreground size-8" aria-hidden />
        <p className="font-medium">Aucun patient trouvé</p>
        <p className="text-muted-foreground text-sm">Modifiez la recherche ou les filtres.</p>
      </div>
    );
  }

  return (
    <div className="bg-card overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Patient</TableHead>
            <TableHead>Naissance</TableHead>
            <TableHead>Institut</TableHead>
            {showDoctor ? <TableHead>Médecin référent</TableHead> : null}
            <TableHead className="hidden lg:table-cell">Contact</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {patients.map((patient) => (
            <TableRow key={patient.id}>
              <TableCell>
                <Link href={`${basePath}/${patient.id}`} className="font-medium hover:underline">
                  {patient.lastName.toUpperCase()} {patient.firstName}
                </Link>
                {patient.archivedAt ? (
                  <Badge variant="outline" className="ml-2 rounded-md">
                    Archivé
                  </Badge>
                ) : null}
              </TableCell>
              <TableCell className="tabular-nums">
                {formatBirthDate(patient.birthDate)}{" "}
                <span className="text-muted-foreground">({ageFrom(patient.birthDate)} ans)</span>
              </TableCell>
              <TableCell>
                <InstituteBadge institute={patient.institute} />
              </TableCell>
              {showDoctor ? (
                <TableCell className="text-muted-foreground">
                  {patient.primaryDoctor?.name ?? "—"}
                </TableCell>
              ) : null}
              <TableCell className="text-muted-foreground hidden lg:table-cell">
                <div className="text-sm">{patient.phone}</div>
                <div className="text-xs">{patient.email}</div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-muted-foreground border-t px-4 py-2 text-xs">
        {patients.length} patient{patients.length > 1 ? "s" : ""}
      </p>
    </div>
  );
}
