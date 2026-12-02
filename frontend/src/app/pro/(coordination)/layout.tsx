"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// Pages only coordinators lead.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["coordinator"]}>{children}</RequireAuth>;
}
