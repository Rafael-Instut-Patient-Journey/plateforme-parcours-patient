import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useMe, type Role } from "../../api/identity_access";
import { session } from "../../api/core/session";
import { QueryState } from "../feedback/QueryState";
import { NotAllowedState } from "../feedback/states";
import { homeFor } from "@/lib/navigation";
import { paths } from "@/lib/paths";
import { Redirect } from "./Redirect";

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
  return (
    <QueryState query={me}>
      {(user) => (roles && !roles.includes(user.role) ? <NotAllowedState /> : children)}
    </QueryState>
  );
}

/** "/" sends each person to their own home page. */
export function RoleHome() {
  const me = useMe();
  return <QueryState query={me}>{(user) => <Redirect to={homeFor(user.role)} />}</QueryState>;
}
