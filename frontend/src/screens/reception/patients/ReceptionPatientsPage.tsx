"use client";

import { ChevronRight, Phone, Search, UserPlus, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import type { Schemas } from "../../../api/core/client";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { formatDate, formatPhone } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { RegisterPatientForm } from "./RegisterPatientForm";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { paths } from "@/lib/paths";

type Patient = Schemas["PatientAdministrative"];

export function ReceptionPatientsPage() {
  const { t } = useTranslation();
  // The day board hands over its search ("?q=…") so reception doesn't type the name twice.
  const params = useSearchParams();
  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const patients = usePatients(useDebouncedValue(search));
  const searchId = useId();
  const hintId = useId();
  usePageTitle(t("receptionPatients.title"));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Title and registration share a row; opened, the form takes the full width under the title. */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-4">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">
          {t("receptionPatients.title")}
        </h1>
        <details className="group/register w-full open:rounded-card open:border open:border-border-strong open:bg-card open:shadow-card sm:w-auto sm:open:w-full">
          <summary
            className={cn(
              buttonVariants({ variant: "outline" }),
              "flex w-full cursor-pointer list-none shadow-card sm:ml-auto sm:w-fit [&::-webkit-details-marker]:hidden",
              "group-open/register:m-3 group-open/register:w-auto group-open/register:border-transparent group-open/register:shadow-none sm:group-open/register:ml-auto",
            )}
          >
            <UserPlus
              className="text-primary group-open/register:hidden"
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <X
              className="hidden text-muted-foreground group-open/register:block"
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {t("receptionPatients.register")}
          </summary>
          <div className="px-5 pb-5 md:px-6 md:pb-6">
            <RegisterPatientForm />
          </div>
        </details>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={searchId} className="text-sm font-medium">
          {t("receptionPatients.search")}
        </label>
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            id={searchId}
            className="h-12 pl-11 shadow-card"
            type="search"
            autoComplete="off"
            aria-describedby={hintId}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <p id={hintId} className="text-sm text-muted-foreground">
          {t("receptionPatients.searchHint")}
        </p>
      </div>

      <QueryState
        query={patients}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: search ? t("receptionPatients.noMatch") : t("receptionPatients.none"),
        }}
      >
        {(list) => (
          <ul className="grid divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
            {list.map((patient) => (
              <DirectoryRow key={patient.id} patient={patient} />
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}

/**
 * One patient: initials, name, birth date (how reception tells namesakes apart) and phone. On a
 * phone the number joins the second line instead of wrapping under the chevron.
 */
function DirectoryRow({ patient }: { patient: Patient }) {
  const { t } = useTranslation();
  const name = `${patient.first_name} ${patient.last_name}`;
  const phone = patient.phone ? formatPhone(patient.phone) : null;
  return (
    <li>
      <Link
        href={paths.reception.patient(patient.id)}
        className="group/row flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:px-5"
      >
        <Avatar className="size-10 shrink-0" aria-hidden="true">
          <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <strong className="truncate font-semibold">{name}</strong>
          <span className="text-sm text-muted-foreground">
            {t("receptionPatients.bornOn", { date: formatDate(patient.birth_date) })}
          </span>
          {phone && (
            // Phones: the number gets its own line, so it never breaks against the chevron.
            <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums sm:hidden">
              <Phone size={13} strokeWidth={1.75} aria-hidden="true" />
              {phone}
            </span>
          )}
        </span>
        <span className="hidden w-40 shrink-0 items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums sm:flex">
          {phone && (
            <>
              <Phone size={14} strokeWidth={1.75} aria-hidden="true" />
              {phone}
            </>
          )}
        </span>
        <ChevronRight
          className="shrink-0 text-muted-foreground transition-transform group-hover/row:translate-x-0.5"
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
