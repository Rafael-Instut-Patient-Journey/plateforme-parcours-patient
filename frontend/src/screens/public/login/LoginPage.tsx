"use client";

import { Clock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useRouter, useSearchParams } from "next/navigation";

import { useLogin, useQuickLoginAccounts } from "../../../api/identity_access";
import { ApiError } from "../../../api/core/client";
import { useScenarios } from "../../../api/scenarios";
import { session } from "../../../api/core/session";
import { Button } from "../../../components/forms/Button";
import { QuickLoginAccounts } from "../../../components/demo/QuickLoginAccounts";
import { ScenarioList } from "../../../components/demo/ScenarioList";
import { TextField } from "../../../components/forms/TextField";
import { paths } from "@/lib/paths";
import { Redirect } from "../../../components/layout/Redirect";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { ConvergingPaths } from "./ConvergingPaths";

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
  const scenarios = useScenarios().data ?? [];
  const hasDemo = quickAccounts.length > 0 || scenarios.length > 0;
  usePageTitle(t("login.heading"));

  if (session.getToken()) return <Redirect to={paths.home} />;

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 md:gap-16">
      <div className="grid w-full items-stretch gap-8 md:grid-cols-12 md:gap-10 lg:gap-16">
        {/* Phone: the form comes first and the picture follows, compact. */}
        <div className="flex w-full max-w-md flex-col gap-2 self-center max-md:mx-auto md:order-2 md:col-span-6 lg:col-span-5">
          <h1 className="text-3xl leading-tight font-medium tracking-tight md:text-4xl">{t("login.title")}</h1>
          <p className="mb-6 text-muted-foreground">{t("login.intro")}</p>

          {params.get("session") === "expiree" && (
            <p className="mb-6 flex items-start gap-3 rounded-lg bg-primary-soft px-4 py-3" role="status">
              <Clock className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
              {t("login.expired")}
            </p>
          )}

          <form className="flex w-full flex-col items-stretch gap-5" onSubmit={submit}>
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

            <Button type="submit" size="lg" className="mt-1 w-full" pending={login.isPending}>
              {t("login.submit")}
            </Button>
          </form>
        </div>

        <section
          aria-labelledby="identity-title"
          className="relative isolate flex flex-col overflow-hidden rounded-card bg-primary-soft pb-36 text-primary md:order-1 md:pb-0 md:col-span-6 md:min-h-136 lg:col-span-7"
        >
          <div className="relative z-10 flex max-w-md flex-col gap-2 p-5 md:gap-3 md:p-10">
            <p className="text-sm font-semibold">Institut Rafaël</p>
            <h2
              id="identity-title"
              className="text-2xl leading-tight font-semibold tracking-tighter text-foreground md:text-4xl lg:text-5xl"
            >
              {t("login.identityTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground md:text-base">{t("login.identityText")}</p>
          </div>
          <ConvergingPaths className="absolute inset-0 size-full" />
        </section>
      </div>

      {hasDemo && (
        // Demo shortcuts, on only while the API has the demo password: enter a space in one click.
        <section aria-labelledby="demo-title" className="flex flex-col gap-6 border-t border-border pt-8">
          <div className="max-w-2xl">
            <h2 id="demo-title" className="text-2xl font-semibold tracking-tight">
              {t("login.demoTitle")}
            </h2>
            <p className="mt-1 text-muted-foreground">{t("login.demoText")}</p>
          </div>
          {quickAccounts.length > 0 && (
            <QuickLoginAccounts accounts={quickAccounts} onSignedIn={() => router.replace(from)} />
          )}
          {scenarios.length > 0 && (
            <section aria-labelledby="scenarios-title" className="flex flex-col gap-3">
              <div>
                <h2 id="scenarios-title" className="text-lg font-semibold tracking-tight">
                  {t("scenarios.title")}
                </h2>
                <p className="text-sm text-muted-foreground">{t("scenarios.intro")}</p>
              </div>
              <ScenarioList scenarios={scenarios} compact />
            </section>
          )}
        </section>
      )}
    </div>
  );
}
