import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { PathwaysTable } from "@/components/pathways/pathways-table";
import { cn } from "@/lib/utils";
import { requireRole } from "@/modules/auth/session";
import { listPathways, type PathwayFilters } from "@/modules/pathways/service";

export const metadata: Metadata = { title: "Parcours" };

const VIEWS = {
  bilans: { label: "Bilans à prévoir", filters: { reviewDue: true } },
  "en-cours": { label: "En cours", filters: { status: "EN_COURS" } },
  hdj: { label: "Hôpital de jour à planifier", filters: { status: "HDJ_A_PLANIFIER" } },
  termines: { label: "Terminés", filters: { status: "TERMINE" } },
  tous: { label: "Tous", filters: {} },
} as const satisfies Record<string, { label: string; filters: PathwayFilters }>;

type View = keyof typeof VIEWS;

export default async function CoordinationPathwaysPage({
  searchParams,
}: PageProps<"/coordination/parcours">) {
  const user = await requireRole("COORDINATION");
  const params = await searchParams;
  const view: View = (Object.keys(VIEWS) as View[]).find((v) => v === params.vue) ?? "bilans";
  const mine = params.referente === "1";
  const pathways = await listPathways(user, {
    ...VIEWS[view].filters,
    coordinatorId: mine ? user.id : undefined,
  });
  const href = (v: View, m: boolean) => `/coordination/parcours?vue=${v}${m ? "&referente=1" : ""}`;

  return (
    <>
      <PageHeader
        title="Parcours"
        description="Suivi de chaque patient : hôpital de jour, bilans tous les 2 à 3 mois, bilan final."
      />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label="Vue" className="bg-muted flex flex-wrap rounded-lg p-1 text-sm">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <Link
                key={v}
                href={href(v, mine)}
                aria-current={view === v ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 font-medium",
                  view === v
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {VIEWS[v].label}
              </Link>
            ))}
          </nav>
          <Link
            href={href(view, !mine)}
            className="text-primary text-sm font-medium hover:underline"
          >
            {mine ? "Voir tous les parcours" : "Voir mes patients référents"}
          </Link>
        </div>
        <PathwaysTable pathways={pathways} basePath="/coordination" />
      </div>
    </>
  );
}
