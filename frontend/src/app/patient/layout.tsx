"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// CordiMoi: patients.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["patient"]}>{children}</RequireAuth>;
}
