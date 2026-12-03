"use client";

import { BarChart3, ChevronRight, CircleHelp, Plus, ScrollText, Search, X, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { paths } from "@/lib/paths";
import { cn } from "cn";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { useAccounts, type Role } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ResizableSplit } from "../../../components/layout/ResizableSplit";
import { PageHeader } from "../../../components/layout/PageHeader";
import { spaceFor } from "../../../lib/space";
import { CreateAccountForm } from "./CreateAccountForm";

const ROLES: Role[] = ["professional", "coordinator", "secretary", "patient", "admin"];
// The directory's columns on a wide screen; on a phone each row stacks.
const COLUMNS = "md:grid md:grid-cols-12 md:items-center md:gap-x-4";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

/** One line of the settings list: where it goes, and what you'll do there. */
function SettingLink({
  href,
  icon: Icon,
  title,
  hint,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <Icon size={18} strokeWidth={1.7} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-medium">{title}</span>
          <span className="text-sm text-muted-foreground">{hint}</span>
        </span>
        <ChevronRight size={16} strokeWidth={1.7} className="shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

/** The directory toolbar: one bar, search on the left and the role on the right. */
function Toolbar({
  search,
  onSearch,
  role,
  onRole,
}: {
  search: string;
  onSearch: (value: string) => void;
  role: Role | "";
  onRole: (value: Role | "") => void;
}) {
  const { t } = useTranslation();
  const searchId = useId();
  const roleId = useId();
  return (
    <div className="flex flex-col rounded-card border border-border bg-card sm:flex-row sm:items-stretch">
      <div className="relative flex min-w-0 flex-1 items-center rounded-t-card focus-within:ring-2 focus-within:ring-ring sm:rounded-l-card sm:rounded-tr-none">
        <label htmlFor={searchId} className="sr-only">
          {t("accounts.search")}
        </label>
        <Search
          size={18}
          strokeWidth={1.7}
          className="pointer-events-none absolute left-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id={searchId}
          type="text"
          role="searchbox"
          inputMode="search"
          enterKeyHint="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          autoComplete="off"
          placeholder={t("accounts.searchPlaceholder")}
          className="h-12 w-full min-w-0 bg-transparent pr-10 pl-11 text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearch("")}
            className="absolute right-1 inline-flex size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X size={16} strokeWidth={1.7} aria-hidden="true" />
            <span className="sr-only">{t("accounts.clearSearch")}</span>
          </button>
        )}
      </div>
      <div className="relative flex items-center gap-2 border-t border-border rounded-b-card px-4 focus-within:ring-2 focus-within:ring-ring sm:w-64 sm:border-t-0 sm:border-l sm:rounded-r-card sm:rounded-bl-none">
        <label htmlFor={roleId} className="shrink-0 text-sm text-muted-foreground">
          {t("accounts.role")}
        </label>
        <select
          id={roleId}
          value={role}
          onChange={(event) => onRole(event.target.value as Role | "")}
          className="h-12 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-6 text-base font-medium text-foreground outline-none"
        >
          <option value="">{t("accounts.allRoles")}</option>
          {ROLES.map((value) => (
            <option key={value} value={value}>
              {t(`labels.role.${value}`)}
            </option>
          ))}
        </select>
        <ChevronRight
          size={16}
          strokeWidth={1.7}
          className="pointer-events-none absolute right-4 rotate-90 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export function AccountsPage() {
  const { t } = useTranslation();
  const accounts = useAccounts();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [creating, setCreating] = useState(false);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("accounts.title")}>
        <Button
          onClick={() => setCreating((value) => !value)}
          variant={creating ? "secondary" : "primary"}
          aria-expanded={creating}
          aria-controls="new-account-form"
        >
          {creating ? (
            <X size={18} strokeWidth={1.7} aria-hidden="true" />
          ) : (
            <Plus size={18} strokeWidth={1.7} aria-hidden="true" />
          )}{" "}
          {creating ? t("accounts.closeForm") : t("accounts.create")}
        </Button>
      </PageHeader>
      <div id="new-account-form" hidden={!creating}>
        {creating && (
          <section
            className="mb-8 rounded-card border border-border bg-card p-5 md:p-6"
            aria-labelledby="new-account-title"
          >
            <h2 id="new-account-title" className="mb-1 text-lg font-semibold tracking-tight">
              {t("accounts.formTitle")}
            </h2>
            <p className="mb-5 text-sm text-muted-foreground">{t("accounts.formIntro")}</p>
            <CreateAccountForm />
          </section>
        )}
      </div>
      <ResizableSplit id="accounts" sidePosition="right" defaultSide={32} gutter="mx-5" className="items-start">
        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="directory-title">
          <h2 id="directory-title" className="sr-only">
            {t("accounts.directory")}
          </h2>
          <Toolbar search={search} onSearch={setSearch} role={role} onRole={setRole} />
          <QueryState query={accounts} empty={{ isEmpty: (list) => list.length === 0, title: t("accounts.empty") }}>
            {(list) => {
              const term = search.trim().toLocaleLowerCase();
              const visible = list.filter(
                (account) =>
                  (!role || account.role === role) &&
                  [account.full_name, account.email, t(`labels.role.${account.role}`), account.discipline ?? ""].some(
                    (value) => value.toLocaleLowerCase().includes(term),
                  ),
              );
              const filtered = visible.length !== list.length;
              return (
                <>
                  <p className="text-sm text-muted-foreground" role="status">
                    {filtered
                      ? t("accounts.countOf", { count: visible.length, total: list.length })
                      : t("accounts.count", { count: list.length })}
                  </p>
                  {visible.length === 0 ? (
                    <div className="flex flex-col items-start gap-3 rounded-card border border-border bg-card px-5 py-6">
                      <p>{t("accounts.noMatch")}</p>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSearch("");
                          setRole("");
                        }}
                      >
                        {t("accounts.resetFilters")}
                      </Button>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-card border border-border bg-card">
                      <div
                        className={cn(
                          COLUMNS,
                          "hidden border-b border-border px-5 py-2.5 text-xs font-medium text-muted-foreground",
                        )}
                        aria-hidden="true"
                      >
                        <span className="col-span-6 pl-13">{t("accounts.colName")}</span>
                        <span className="col-span-3">{t("accounts.colRole")}</span>
                        <span className="col-span-3">{t("accounts.colDiscipline")}</span>
                      </div>
                      <ul className="divide-y divide-border">
                        {visible.map((a) => (
                          // Each account wears its space's colour: the same colours people see when they log in.
                          <li key={a.id}>
                            <article
                              className={cn(COLUMNS, "flex min-w-0 items-center gap-3 px-4 py-3.5 md:px-5")}
                              data-space={spaceFor(a.role).key}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3 md:col-span-6">
                                <Avatar className="size-10 shrink-0" aria-hidden="true">
                                  <AvatarFallback className="bg-primary-soft text-sm font-semibold tracking-wide text-primary">
                                    {initials(a.full_name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="grid min-w-0 gap-0.5">
                                  <h3 className="font-medium break-words">{a.full_name}</h3>
                                  <p className="text-sm break-all text-muted-foreground">{a.email}</p>
                                  <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground md:hidden">
                                    <span className="text-foreground">{t(`labels.role.${a.role}`)}</span>
                                    {a.discipline && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{a.discipline}</span>
                                      </>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <p className="hidden items-center gap-2 text-sm md:col-span-3 md:flex">
                                <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                                {t(`labels.role.${a.role}`)}
                              </p>
                              <p className="hidden text-sm break-words text-muted-foreground md:col-span-3 md:block">
                                {a.discipline ?? <span aria-label={t("accounts.noDiscipline")}>—</span>}
                              </p>
                            </article>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              );
            }}
          </QueryState>
        </section>
        <aside className="flex min-w-0 flex-col gap-8" aria-label={t("accounts.settingsTitle")}>
          <section aria-labelledby="settings-title">
            <h2 id="settings-title" className="mb-3 text-sm font-semibold">
              {t("accounts.settingsTitle")}
            </h2>
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              <SettingLink
                href={paths.admin.audit}
                icon={ScrollText}
                title={t("nav.adminAudit")}
                hint={t("accounts.auditHint")}
              />
              <SettingLink
                href={paths.admin.faq}
                icon={CircleHelp}
                title={t("nav.adminFaq")}
                hint={t("accounts.faqHint")}
              />
              <SettingLink
                href={paths.admin.dashboard}
                icon={BarChart3}
                title={t("nav.dashboard")}
                hint={t("accounts.dashboardHint")}
              />
            </ul>
          </section>
          <section aria-labelledby="roles-title">
            <h2 id="roles-title" className="mb-1 text-sm font-semibold">
              {t("accounts.rolesTitle")}
            </h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("accounts.rolesNote")}</p>
            <dl className="flex flex-col gap-3 text-sm">
              {ROLES.map((value) => (
                <div key={value} className="flex gap-3">
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                    data-space={spaceFor(value).key}
                    aria-hidden="true"
                  />
                  <div className="grid gap-0.5">
                    <dt className="font-medium">{t(`labels.role.${value}`)}</dt>
                    <dd className="text-muted-foreground">{t(`accounts.access.${value}`)}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </ResizableSplit>
    </div>
  );
}
