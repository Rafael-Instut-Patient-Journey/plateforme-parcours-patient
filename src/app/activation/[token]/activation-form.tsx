"use client"

import { useActionState, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { Notice } from "@/components/notice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useT } from "@/lib/i18n/client"
import { createAccount, type ActivationState } from "./actions"

/** Trois champs, sur un seul écran : date de naissance, adresse, mot de passe. */
export function ActivationForm({ token, email }: { token: string; email: string }) {
  const t = useT()
  // Champs contrôlés : une erreur ne fait pas retaper ce qui était juste.
  const [values, setValues] = useState({ birthDate: "", email, password: "" })
  const [visible, setVisible] = useState(false)
  const [state, action, pending] = useActionState<ActivationState, FormData>(createAccount.bind(null, token), {
    error: null,
    field: null,
  })
  const bind = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  })
  const describe = (field: ActivationState["field"], help: string) => (state.field === field ? `${help} activation-error` : help)

  return (
    <form action={action} className="mt-8 flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="birthDate">{t.activation.birthDate}</Label>
        <Input
          id="birthDate"
          name="birthDate"
          type="date"
          autoComplete="bday"
          required
          {...bind("birthDate")}
          aria-invalid={state.field === "birthDate" ? true : undefined}
          aria-describedby={describe("birthDate", "birthDate-help")}
        />
        <p id="birthDate-help" className="text-sm text-muted-foreground">
          {t.activation.birthDateHelp}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t.activation.email}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          required
          {...bind("email")}
          aria-invalid={state.field === "email" ? true : undefined}
          aria-describedby={describe("email", "email-help")}
        />
        <p id="email-help" className="text-sm text-muted-foreground">
          {t.activation.emailHelp}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">{t.activation.password}</Label>
        <div className="flex gap-2">
          <Input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            required
            maxLength={72}
            {...bind("password")}
            aria-invalid={state.field === "password" ? true : undefined}
            aria-describedby={describe("password", "password-help")}
          />
          <Button type="button" variant="outline" aria-controls="password" aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
            {visible ? t.activation.hide : t.activation.show}
          </Button>
        </div>
        <p id="password-help" className="text-sm text-muted-foreground">
          {t.activation.passwordHelp}
        </p>
      </div>
      <div aria-live="polite" className="empty:hidden">
        {state.error ? (
          <div id="activation-error">
            <Notice tone="error">{state.error}</Notice>
          </div>
        ) : null}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
        {pending ? t.activation.submitting : t.activation.submit}
      </Button>
    </form>
  )
}
