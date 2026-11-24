import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NewUserDialog } from "@/components/users/new-user-dialog";
import { formatDate } from "@/lib/format";
import { listPatientsWithoutAccount, listUsers } from "@/modules/auth/accounts";
import { practitionerTitle } from "@/modules/auth/disciplines";
import { ROLE_LABELS } from "@/modules/auth/roles";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const user = await requireRole("SECRETARIAT");
  const [accounts, patients] = await Promise.all([
    listUsers(user),
    listPatientsWithoutAccount(user),
  ]);

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description={`${accounts.length} comptes ayant accès à la plateforme.`}
        actions={<NewUserDialog patients={patients} />}
      />
      <div className="bg-card overflow-x-auto rounded-xl border">
        <Table>
          <caption className="sr-only">Comptes utilisateurs</caption>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Profil</TableHead>
              <TableHead>Adresse e-mail</TableHead>
              <TableHead className="hidden md:table-cell">Précisions</TableHead>
              <TableHead className="hidden md:table-cell">Créé le</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell className="font-medium">
                  {account.name}
                  {account.id === user.id ? (
                    <span className="text-muted-foreground font-normal"> (vous)</span>
                  ) : null}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="rounded-md">
                    {ROLE_LABELS[account.role]}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{account.email}</TableCell>
                <TableCell className="text-muted-foreground hidden md:table-cell">
                  {account.role === "PATIENT" && account.patientId ? (
                    <Link
                      href={`/secretariat/patients/${account.patientId}`}
                      className="text-foreground hover:underline"
                    >
                      Voir le dossier patient
                    </Link>
                  ) : account.role === "SOIGNANT" ? (
                    practitionerTitle(account)
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground hidden tabular-nums md:table-cell">
                  {formatDate(account.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
