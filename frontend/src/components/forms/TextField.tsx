import { useId, type InputHTMLAttributes } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

/** Label above the input, hint or error below it, wired up for screen readers. */
export function TextField({ label, error, hint, id, className, ...rest }: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;

  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Input
        {...rest}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? noteId : undefined}
      />
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={noteId}>{hint}</FieldDescription>
      )}
    </Field>
  );
}
