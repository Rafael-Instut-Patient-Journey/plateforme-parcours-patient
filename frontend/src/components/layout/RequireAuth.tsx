import type { UseQueryResult } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useMe, type Role } from "../../api/identity_access";
import { ApiError } from "../../api/core/client";
import { session } from "../../api/core/session";
import { ErrorState, LoadingState, NotAllowedState } from "../feedback/states";
import { homeFor } from "@/lib/navigation";
import { paths } from "@/lib/paths";
import { Redirect } from "./Redirect";

type Me = NonNullable<ReturnType<typeof useMe>["data"]>;

/**
 * The logged-in account, or why it isn't there yet. Only a 401 means the session is over, and the
 * API client already sends the person to the login page then; any other failure (a server error,
 * no network) keeps the session and offers to try again.
 */
function MeState({ me, children }: { me: UseQueryResult<Me>; children: (user: Me) => ReactNode }) {
  const { t } = useTranslation();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    if (me.error instanceof ApiError && me.error.status === 401) return <LoadingState />;
    if (me.error instanceof ApiError && me.error.status === 403) return <NotAllowedState />;
    return (
      <ErrorState
        title={t("feedback.spaceErrorTitle")}
        hint={t("feedback.spaceErrorHint")}
        tone="neutral"
        onRetry={() => void me.refetch()}
        retrying={me.isFetching}
      />
    );
  }
  return <>{children(me.data)}</>;
}

/**
 * Pages behind a login. `roles` only decides what the menu leads to: the API still checks
 * every permission and answers 403 otherwise.
 */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const pathname = usePathname();
  const me = useMe();

  if (!session.getToken()) {
    return <Redirect to={`${paths.login}?${new URLSearchParams({ from: pathname })}`} />;
  }
  return <MeState me={me}>{(user) => (roles && !roles.includes(user.role) ? <NotAllowedState /> : children)}</MeState>;
}

/** "/" sends each person to their own home page. */
export function RoleHome() {
  const me = useMe();
  return <MeState me={me}>{(user) => <Redirect to={homeFor(user.role)} />}</MeState>;
}
