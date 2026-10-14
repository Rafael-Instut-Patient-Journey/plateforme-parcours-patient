"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function SpaceError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorPanel {...props} homeHref="/medecin" homeLabel="Revenir au tableau de bord" />;
}
