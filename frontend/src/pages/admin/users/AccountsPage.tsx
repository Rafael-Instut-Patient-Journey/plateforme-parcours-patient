import { ArrowRight, CircleHelp, Plus, ScrollText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { paths } from "../../../app/paths";

import { useAccounts, type Role } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { spaceFor } from "../../../lib/space";
import { CreateAccountForm } from "./CreateAccountForm";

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
    <div className="rf-directory-page">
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
      <div className="rf-admin-create" id="new-account-form" hidden={!creating}>
        {creating && (
          <div className="rf-panel rf-section">
            <CreateAccountForm />
          </div>
        )}
      </div>
      <div className="rf-toolbar rf-directory-toolbar">
        <div className="rf-directory-search">
          <TextField
            type="search"
            label={t("accounts.search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="rf-directory-role">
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
        {accounts.data && <span className="rf-muted">{t("accounts.count", { count: accounts.data.length })}</span>}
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
              <p className="rf-muted" role="status">
                {t("accounts.noMatch")}
              </p>
            );
          return (
            <div className="rf-people">
              {visible.map((a) => (
                // Each account wears its space's colour: the same colours people see when they log in.
                <article key={a.id} className="rf-person-card" data-space={spaceFor(a.role).key}>
                  <span className="rf-avatar rf-avatar--lg" aria-hidden="true">
                    {initials(a.full_name)}
                  </span>
                  <div className="rf-person-card__text">
                    <h3 className="rf-person-card__name">{a.full_name}</h3>
                    <p className="rf-person-card__email">{a.email}</p>
                    <p className="rf-person-card__tags">
                      <span className="rf-tag">{t(`labels.role.${a.role}`)}</span>
                      {a.discipline && <span className="rf-tag rf-tag--quiet">{a.discipline}</span>}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          );
        }}
      </QueryState>
      <section className="rf-admin-resources" aria-labelledby="admin-resources-title">
        <h2 id="admin-resources-title" className="rf-title">
          {t("accounts.resourcesTitle")}
        </h2>
        <div className="rf-grid">
          <Link className="rf-admin-resource" to={paths.admin.audit}>
            <ScrollText size={22} aria-hidden="true" />
            <span>
              <strong>{t("nav.adminAudit")}</strong>
              <span>{t("accounts.auditHint")}</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link className="rf-admin-resource" to={paths.admin.faq}>
            <CircleHelp size={22} aria-hidden="true" />
            <span>
              <strong>{t("nav.adminFaq")}</strong>
              <span>{t("accounts.faqHint")}</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export { AccountsPage as Component };
