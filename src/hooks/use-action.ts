"use client";

import { useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/errors";

/**
 * Runs a server action, shows its message as a toast and refreshes the live
 * boards (agenda, waiting room) so every change is visible immediately.
 */
export function useServerAction() {
  const [pending, startTransition] = useTransition();
  const queryClient = useQueryClient();

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    onSuccess?: (data: T | undefined) => void,
  ) {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          if (result.message) toast.success(result.message);
          onSuccess?.(result.data);
        } else {
          toast.error(result.error);
        }
      } catch {
        toast.error("Une erreur est survenue. Veuillez réessayer.");
      } finally {
        await queryClient.invalidateQueries();
      }
    });
  }

  return { pending, run };
}
