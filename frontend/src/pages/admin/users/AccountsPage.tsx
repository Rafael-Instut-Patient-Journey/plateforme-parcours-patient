import { useTranslation } from "react-i18next";

import { useAccounts } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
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

  return (
    <div style={{ maxWidth: "1080px", margin: "0 auto" }}>
      <PageHeader title={t("accounts.title")} />

      {/* Le formulaire de création, bien enveloppé dans son accordéon */}
      <details className="rf-disclosure rf-section" style={{ marginBottom: "var(--space-7)" }}>
        <summary>{t("accounts.create")}</summary>
        <div className="rf-disclosure__body">
          <CreateAccountForm />
        </div>
      </details>

      <QueryState query={accounts} empty={{ isEmpty: (list) => list.length === 0, title: t("accounts.empty") }}>
        {(list) => (
          <div className="rf-people">
            {list.map((a) => (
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
        )}
      </QueryState>
    </div>
  );
}

export { AccountsPage as Component };
