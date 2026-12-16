import { cn } from "cn"

/** Marque Cordi (PR #1, public/brand/cordi-mark.svg), en ligne pour suivre la couleur de l'espace. */
export function CordiMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill="var(--primary)" />
      <path d="M21.6 10.4a8 8 0 1 0 0 11.2" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="18.2" cy="16" r="2.6" fill="var(--primary-foreground)" />
    </svg>
  )
}

export function Brand({ space, className }: { space?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <CordiMark />
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight">Cordi</div>
        {space ? <div className="text-xs text-muted-foreground">{space}</div> : null}
      </div>
    </div>
  )
}
