import { ChevronRight, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { useQuickLogin, type QuickLoginAccount } from "../../api/identity_access";
import { initials } from "../../lib/initials";
import { spaceFor } from "../../lib/space";

/** One button per demo account: a single click signs in, no password. */
export function QuickLoginAccounts({
  accounts,
  onSignedIn,
}: {
  accounts: QuickLoginAccount[];
  onSignedIn: () => void;
}) {
  const { t } = useTranslation();
  const quickLogin = useQuickLogin();

  return (
    <section aria-labelledby="quick-login-title" className="flex flex-col gap-3">
      <div>
        <h2 id="quick-login-title" className="text-lg font-semibold tracking-tight">
          {t("login.quickLabel")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("login.quickHint")}</p>
      </div>
      {quickLogin.isError && (
        <p className="rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive" role="alert">
          {t("login.quickError")}
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => {
          const pending = quickLogin.isPending && quickLogin.variables === account.id;
          return (
            // Each account wears the colour of the space it opens.
            <li key={account.id} data-space={spaceFor(account.role).key}>
              <button
                type="button"
                disabled={quickLogin.isPending}
                aria-busy={pending || undefined}
                onClick={() => quickLogin.mutate(account.id, { onSuccess: onSignedIn })}
                className="flex min-h-16 w-full items-center gap-3 rounded-card border border-border bg-card px-4 py-3 text-left transition-colors outline-none hover:border-border-strong hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
              >
                <Avatar className="size-10">
                  <AvatarFallback className="bg-primary-soft font-semibold text-primary">
                    {initials(account.full_name)}
                  </AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{account.full_name}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {[t(`labels.role.${account.role}`), account.discipline].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {pending ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
