"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n/client"
import { draftKey } from "@/lib/draft"

/** Bouton « Commencer » qui devient « Reprendre » si un brouillon existe sur cet appareil. */
export function AssignmentStart({
  id,
  href,
  primary,
  title,
}: {
  id: string
  href: string
  primary?: boolean
  title: string
}) {
  const t = useT()
  const [hasDraft, setHasDraft] = useState(false)
  useEffect(() => {
    try {
      setHasDraft(Boolean(window.localStorage.getItem(draftKey(id))))
    } catch {
      setHasDraft(false)
    }
  }, [id])
  const label = hasDraft ? t.patient.home.resume : t.patient.home.start
  return (
    <div className="flex items-center gap-3">
      {hasDraft ? <span className="hidden text-xs text-muted-foreground sm:inline">{t.patient.questionnaires.draft}</span> : null}
      <Button asChild variant={primary ? "default" : "outline"} size={primary ? "default" : "sm"}>
        <Link href={href} aria-label={`${label} : ${title}`}>
          {label}
        </Link>
      </Button>
    </div>
  )
}
