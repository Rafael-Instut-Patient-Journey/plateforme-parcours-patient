"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// Shared task list: reception, practitioners and coordinators.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["secretary", "professional", "coordinator"]}>{children}</RequireAuth>;
}
