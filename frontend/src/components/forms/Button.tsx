import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";

import { Button as UiButton } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof UiButton>, "variant"> & {
  /** primary: the one main action of an area · secondary: other actions · quiet: low-key actions. */
  variant?: "primary" | "secondary" | "quiet" | "destructive";
  /** While true the button shows a spinner and can't be clicked again. */
  pending?: boolean;
};

const VARIANT = { primary: "default", secondary: "outline", quiet: "ghost", destructive: "destructive" } as const;

/** The shared Cordi button (components/ui/button) with our names for its variants and a pending state. */
export function Button({ variant = "primary", pending = false, disabled, children, ...rest }: Props) {
  return (
    <UiButton
      type="button"
      {...rest}
      variant={VARIANT[variant]}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </UiButton>
  );
}
