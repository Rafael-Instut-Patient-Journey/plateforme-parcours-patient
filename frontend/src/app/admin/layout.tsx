"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// Administration.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["admin"]}>{children}</RequireAuth>;
}
