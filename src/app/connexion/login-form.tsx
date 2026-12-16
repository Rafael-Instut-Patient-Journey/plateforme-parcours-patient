"use client"

import { useActionState, useRef } from "react"
import { CircleAlert, LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useT } from "@/lib/i18n/client"
import type { AppRole } from "@/lib/types"
import { signIn, type LoginState } from "./actions"

type DemoAccount = { email: string; password: string; role: AppRole; name: string }

export function LoginForm({ inactive, demo }: { inactive: boolean; demo: DemoAccount[] }) {
  const t = useT()
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {
    error: inactive ? t.auth.inactive : null,
    email: "",
  })
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  function fill(account: DemoAccount) {
    if (emailRef.current) emailRef.current.value = account.email
    if (passwordRef.current) passwordRef.current.value = account.password
    passwordRef.current?.form?.querySelector<HTMLButtonElement>("button[type=submit]")?.focus()
  }

  return (
    <>
      <form action={action} className="mt-8 flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            defaultValue={state.email}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "login-error" : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input
            ref={passwordRef}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "login-error" : undefined}
          />
        </div>
        <div aria-live="polite" className="empty:hidden">
          {state.error ? (
            <p id="login-error" className="flex items-start gap-2 rounded-lg bg-destructive-soft px-3 py-2.5 text-sm text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {state.error}
            </p>
          ) : null}
        </div>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
          {pending ? t.auth.submitting : t.auth.submit}
        </Button>
      </form>

      {demo.length ? (
        <section aria-labelledby="demo-title" className="mt-10 border-t border-border pt-6">
          <h2 id="demo-title" className="text-sm font-semibold">
            {t.auth.demoTitle}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.auth.demoIntro}</p>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
            {demo.map((a) => (
              <li key={a.email} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{t.roles[a.role]}</div>
                  <div className="truncate text-xs text-muted-foreground">{t.auth.demoHints[a.role]}</div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fill(a)}
                  aria-label={`${t.auth.demoFill} : ${t.roles[a.role]}, ${a.name}`}
                >
                  {t.auth.demoFill}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
