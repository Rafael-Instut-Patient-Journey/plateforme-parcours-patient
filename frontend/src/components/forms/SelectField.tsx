import { ChevronDown } from "lucide-react";
import { useId, type SelectHTMLAttributes } from "react";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string };

/**
 * A native select with its label above: accessible and familiar on every device (the phone's own
 * picker). Styled like the shared Input, so every field looks the same.
 */
export function SelectField({ label, hint, id, className, children, ...rest }: Props) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <Field className={className}>
      <FieldLabel htmlFor={selectId}>{label}</FieldLabel>
      <div className="relative">
        <select
          {...rest}
          id={selectId}
          aria-describedby={hint ? `${selectId}-hint` : undefined}
          className="h-11 w-full min-w-0 appearance-none rounded-lg border border-input bg-card py-1 pr-10 pl-3 text-base text-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      {hint && <FieldDescription id={`${selectId}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}
