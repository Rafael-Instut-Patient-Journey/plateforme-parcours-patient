import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react"
import { cn } from "cn"

const STYLES = {
  info: { box: "bg-info-soft text-info", Icon: Info },
  success: { box: "bg-success-soft text-success", Icon: CircleCheck },
  warning: { box: "bg-warning-soft text-warning", Icon: TriangleAlert },
  error: { box: "bg-destructive-soft text-destructive", Icon: CircleAlert },
} as const

/** Message court et situé : retour d'action, avertissement, refus. Le texte porte le sens, l'icône le renforce. */
export function Notice({
  tone = "info",
  title,
  children,
  className,
  role,
}: {
  tone?: keyof typeof STYLES
  title?: React.ReactNode
  children?: React.ReactNode
  className?: string
  role?: "status" | "alert"
}) {
  const { box, Icon } = STYLES[tone]
  return (
    <div role={role} className={cn("flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm", box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 text-pretty">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && "mt-0.5", "text-foreground/85")}>{children}</div> : null}
      </div>
    </div>
  )
}

/** État vide : ce qui se passe, et ce qui viendra ensuite. Jamais un zéro trompeur. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-start gap-1 rounded-card border border-dashed border-border-strong/60 px-5 py-6", className)}>
      {icon ? <div className="mb-2 text-muted-foreground [&_svg]:size-5">{icon}</div> : null}
      <p className="text-[15px] font-semibold">{title}</p>
      {children ? <div className="max-w-prose text-sm text-muted-foreground">{children}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}
