import { cn } from "cn"

export function PageHeader({
  title,
  lead,
  actions,
  className,
  children,
}: {
  title: React.ReactNode
  lead?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <header className={cn("mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 max-w-2xl">
        {children}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-balance sm:text-[30px]">{title}</h1>
        {lead ? <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">{lead}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

/** Titre de section : h2 discret, avec un compteur ou une action à droite. */
export function SectionTitle({
  children,
  aside,
  id,
  className,
}: {
  children: React.ReactNode
  aside?: React.ReactNode
  id?: string
  className?: string
}) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-3", className)}>
      <h2 id={id} className="text-[17px] font-semibold tracking-tight">
        {children}
      </h2>
      {aside}
    </div>
  )
}
