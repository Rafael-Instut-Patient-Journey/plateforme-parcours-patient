"use client";

import { ErrorPanel } from "@/components/error-panel";

export default function RootError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main id="contenu" className="flex flex-1 items-center justify-center px-4">
      <ErrorPanel {...props} />
    </main>
  );
}
