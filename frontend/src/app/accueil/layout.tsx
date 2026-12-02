"use client";

import type { ReactNode } from "react";

import { RequireAuth } from "@/components/layout/RequireAuth";

// CordiDesk: reception.
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["secretary"]}>{children}</RequireAuth>;
}
