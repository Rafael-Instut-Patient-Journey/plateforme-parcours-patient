"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// CordiThéra and coordination: practitioners and coordinators.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["professional", "coordinator"]}>{children}</RequireAuth>;
}
