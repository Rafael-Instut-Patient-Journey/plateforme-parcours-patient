"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function SpaceError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorPanel {...props} homeHref="/coordination" homeLabel="Revenir au tableau de bord" />;
}
