"use client";

import { ArrowRight, CircleHelp, Plus, ScrollText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { paths } from "@/lib/paths";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

import { useAccounts, type Role } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { spaceFor } from "../../../lib/space";
import { CreateAccountForm } from "./CreateAccountForm";

// A link to another admin page: a card you can click, with the destination's icon and a hint.
const RESOURCE =
  "flex min-h-20 items-center gap-3 rounded-card border border-border bg-card p-4 text-foreground no-underline shadow-card transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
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
          <Plus size={18} strokeWidth={1.7} aria-hidden="true" /> {t("accounts.create")}
        </Button>
      </PageHeader>
      <div id="new-account-form" hidden={!creating}>
        {creating && (
          <div className="mb-8 flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6">
            <CreateAccountForm />
          </div>
        )}
      </div>
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <div className="max-w-lg min-w-60 flex-1 max-sm:basis-full">
          <TextField
            type="search"
            label={t("accounts.search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="min-w-44 shrink grow-0 basis-60 max-sm:grow max-sm:basis-full">
          <SelectField
            label={t("accounts.role")}
            value={role}
            onChange={(event) => setRole(event.target.value as Role | "")}
          >
            <option value="">{t("accounts.allRoles")}</option>
            {(["patient", "professional", "secretary", "coordinator", "admin"] as const).map((value) => (
              <option key={value} value={value}>
                {t(`labels.role.${value}`)}
              </option>
            ))}
          </SelectField>
        </div>
        {accounts.data && (
          <span className="ml-auto pb-3 text-sm text-muted-foreground">
            {t("accounts.count", { count: accounts.data.length })}
          </span>
        )}
      </div>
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
          if (visible.length === 0)
            return (
              <p className="text-sm text-muted-foreground" role="status">
                {t("accounts.noMatch")}
              </p>
            );
          return (
            <div className="divide-y divide-border rounded-card border border-border bg-card">
              {visible.map((a) => (
                // Each account wears its space's colour: the same colours people see when they log in.
                <article
                  key={a.id}
                  className="flex min-w-0 items-center gap-4 px-4 py-4 md:px-5"
                  data-space={spaceFor(a.role).key}
                >
                  <Avatar className="size-11" aria-hidden="true">
                    <AvatarFallback className="bg-primary-soft text-sm font-semibold tracking-wide text-primary">
                      {initials(a.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 items-center gap-x-4 gap-y-1 md:grid-cols-2">
                    <h3 className="text-base font-semibold break-words md:col-start-1">{a.full_name}</h3>
                    <p className="text-sm break-all text-muted-foreground md:col-start-1">{a.email}</p>
                    <p className="mt-1 flex min-w-0 flex-wrap gap-1 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:justify-end">
                      <Badge variant="tag">{t(`labels.role.${a.role}`)}</Badge>
                      {a.discipline && <Badge variant="tag">{a.discipline}</Badge>}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          );
        }}
      </QueryState>
      <section className="mt-8" aria-labelledby="admin-resources-title">
        <h2 id="admin-resources-title" className="mb-4 text-lg font-semibold tracking-tight">
          {t("accounts.resourcesTitle")}
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Link className={RESOURCE} href={paths.admin.audit}>
            <ScrollText size={22} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="grid min-w-0 flex-1 gap-1">
              <strong className="font-semibold">{t("nav.adminAudit")}</strong>
              <span className="text-sm text-muted-foreground">{t("accounts.auditHint")}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-primary" aria-hidden="true" />
          </Link>
          <Link className={RESOURCE} href={paths.admin.faq}>
            <CircleHelp size={22} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="grid min-w-0 flex-1 gap-1">
              <strong className="font-semibold">{t("nav.adminFaq")}</strong>
              <span className="text-sm text-muted-foreground">{t("accounts.faqHint")}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-primary" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
