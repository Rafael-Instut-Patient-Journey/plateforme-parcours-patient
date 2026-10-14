"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function SpaceError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorPanel {...props} homeHref="/secretariat" homeLabel="Revenir à l'accueil du jour" />;
}
