import type { Metadata } from "next";
import { Download, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/modules/auth/session";
import { RESEARCH_MEASURE_LEGEND } from "@/modules/research/rows";
import { researchCohort } from "@/modules/research/service";

export const metadata: Metadata = { title: "Recherche" };

const GUARANTEES = [
  "Seuls les patients ayant consenti à la recherche dans la charte sont exportés.",
  "Aucun nom, contact, numéro de dossier ni date de naissance : l'âge est donné par tranche de 5 ans.",
  "Chaque patient est désigné par un pseudonyme stable, calculé avec une clé gardée par l'Institut.",
  "Les dates sont réduites au mois ; aucun texte libre (comptes rendus, bilans) n'est exporté.",
  "Chaque export est inscrit au journal d'audit.",
];

export default async function ResearchPage() {
  const user = await requireRole("COORDINATION");
  const cohort = await researchCohort(user);

  return (
    <>
      <PageHeader
        title="Recherche"
        description="Évaluation des soins de support : export anonymisé des parcours, scores et questionnaires."
        actions={
          <Button asChild>
            {/* A plain link: the CSV is generated, audited and downloaded on click. */}
            <a href="/api/research/export" download>
              <Download aria-hidden />
              Télécharger l&apos;export (CSV)
            </a>
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="text-success size-5" aria-hidden />
              Garanties d&apos;anonymisation
            </CardTitle>
            <CardDescription>
              {cohort.consenting} patient{cohort.consenting > 1 ? "s" : ""} sur {cohort.signed}{" "}
              ayant signé la charte {cohort.consenting > 1 ? "ont" : "a"} consenti à la recherche.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {GUARANTEES.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contenu de l&apos;export</CardTitle>
            <CardDescription>
              Une ligne par patient : parcours, objectifs, assiduité, qualité de vie et bien-être
              (0-100), puis la première et la dernière valeur de chaque score.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              {RESEARCH_MEASURE_LEGEND.map((m) => (
                <div key={m.column} className="contents">
                  <dt className="font-mono">{m.column}</dt>
                  <dd className="text-muted-foreground">
                    {m.label} ({m.unit.replace(/^\//, "sur ")})
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
