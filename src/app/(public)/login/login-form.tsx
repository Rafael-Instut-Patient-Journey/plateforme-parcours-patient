"use client";

import { useActionState } from "react";
import { ClipboardList, HeartPulse, LogIn, Route, Stethoscope } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { login, type LoginState } from "./actions";

const DEMO_BUTTONS = [
  { role: "SECRETARIAT", label: "Secrétariat / Admin", icon: ClipboardList },
  { role: "COORDINATION", label: "Coordination", icon: Route },
  { role: "SOIGNANT", label: "Soignant", icon: Stethoscope },
  { role: "PATIENT", label: "Patient", icon: HeartPulse },
] as const;

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {callbackUrl ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}

      {state.error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Adresse e-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            defaultValue={state.email}
            key={state.email}
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mot de passe</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="h-11"
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          <LogIn aria-hidden />
          Se connecter
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-muted-foreground text-xs">ou, pour la démonstration</span>
        <Separator className="flex-1" />
      </div>

      <div className="grid gap-2">
        {DEMO_BUTTONS.map(({ role, label, icon: Icon }) => (
          <Button
            key={role}
            type="submit"
            name="demo"
            value={role}
            variant="outline"
            size="lg"
            className="h-auto min-h-11 w-full justify-start py-2 text-left whitespace-normal"
            disabled={pending}
          >
            <Icon className="text-primary" aria-hidden />
            Se connecter en tant que {label}
          </Button>
        ))}
      </div>
    </form>
  );
}
