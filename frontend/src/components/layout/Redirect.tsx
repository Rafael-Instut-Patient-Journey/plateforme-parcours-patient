"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Sends the person to another page, replacing this one in the history. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return null;
}
