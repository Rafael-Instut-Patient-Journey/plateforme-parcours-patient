"use client";

import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { useLogin, useQuickLogin, useQuickLoginAccounts } from "../../../api/identity_access";
import { ApiError } from "../../../api/core/client";
import { useScenarios } from "../../../api/scenarios";
import { session } from "../../../api/core/session";
import { Button } from "../../../components/forms/Button";
import { CordiMark } from "../../../components/layout/CordiMark";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { paths } from "@/lib/paths";
import { Redirect } from "../../../components/layout/Redirect";

export function LoginPage() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Only a path inside the app, never another site.
  const requested = params.get("from");
  const from = requested?.startsWith("/") && !requested.startsWith("//") ? requested : paths.home;
  const login = useLogin();
  const quickAccounts = useQuickLoginAccounts().data ?? [];
  const quickLogin = useQuickLogin();
  const hasScenarios = (useScenarios().data ?? []).length > 0;

  if (session.getToken()) return <Redirect to={paths.home} />;

  function enterAs(userId: string) {
    if (userId) quickLogin.mutate(userId, { onSuccess: () => router.replace(from) });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate({ email, password }, { onSuccess: () => router.replace(from) });
  }

  const status = login.error instanceof ApiError ? login.error.status : undefined;
  const error =
    status === 401
      ? t("login.errorCredentials")
      : status === 429
        ? t("login.errorTooMany")
        : login.isError
          ? t("login.errorUnavailable")
          : undefined;

  return (
    <div className="rf-login">
      <div className="rf-login__identity">
        <CordiMark size={48} />
        <div>
          <p className="rf-login__identity-kicker">Institut Rafaël</p>
          <h2>{t("login.identityTitle")}</h2>
          <p>{t("login.identityText")}</p>
        </div>
        <div className="rf-login__motif" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="rf-login__card">
        <h1 className="rf-display-xl rf-login__title">{t("login.title")}</h1>
        <p className="rf-login__intro">{t("login.intro")}</p>

        {params.get("session") === "expiree" && (
          <p className="rf-banner" role="status">
            {t("login.expired")}
          </p>
        )}

        <form className="rf-form rf-login__form" onSubmit={submit}>
          <TextField
            label={t("login.email")}
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            label={t("login.password")}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={error}
          />

          <div className="rf-login__submit">
            <Button type="submit" pending={login.isPending}>
              {t("login.submit")}
            </Button>
          </div>
        </form>

        {quickAccounts.length > 0 && (
          <div className="rf-login__quick">
            <SelectField
              label={t("login.quickLabel")}
              hint={quickLogin.isError ? t("login.quickError") : t("login.quickHint")}
              value=""
              disabled={quickLogin.isPending}
              onChange={(event) => enterAs(event.target.value)}
            >
              <option value="">{t("login.quickChoose")}</option>
              {quickAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {[t(`labels.role.${account.role}`), account.full_name, account.discipline]
                    .filter(Boolean)
                    .join(" · ")}
                </option>
              ))}
            </SelectField>
          </div>
        )}

        {hasScenarios && (
          <p className="rf-login__scenarios">
            <Link className="rf-link" href={paths.scenarios}>
              {t("scenarios.loginLink")}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
