"use client";

import { useMe } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
import { CoordinatorHome } from "./CoordinatorHome";
import { PractitionerHome } from "./PractitionerHome";

/**
 * Where practitioners and coordinators land. Their work differs, so each gets its own home:
 * CordiThéra's "Ma journée" for practitioners, the work list for coordinators.
 */
export function StaffHomePage() {
  const me = useMe();
  return (
    <QueryState query={me}>
      {(user) => (user.role === "coordinator" ? <CoordinatorHome /> : <PractitionerHome />)}
    </QueryState>
  );
}
