"use client";

import { RequireAuth, RoleHome } from "@/components/layout/RequireAuth";

/** "/" sends each person to their own home page. */
export default function HomePage() {
  return (
    <RequireAuth>
      <RoleHome />
    </RequireAuth>
  );
}
