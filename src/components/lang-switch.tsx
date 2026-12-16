"use client"

import { useTransition } from "react"
import { Languages } from "lucide-react"
import { cn } from "cn"
import { setLanguage } from "@/app/actions/lang"
import { useLang, useT } from "@/lib/i18n/client"

export function LangSwitch({ className, compact }: { className?: string; compact?: boolean }) {
  const lang = useLang()
  const t = useT()
  const [pending, start] = useTransition()
  const next = lang === "fr" ? "en" : "fr"
  return (
    <button
      type="button"
      onClick={() => start(() => setLanguage(next))}
      disabled={pending}
      lang={next}
      aria-label={`${t.common.language} : ${t.common.switchTo}`}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden="true" />
      {compact ? t.common.switchToShort : t.common.switchTo}
    </button>
  )
}
