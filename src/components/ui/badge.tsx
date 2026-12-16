import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        // Status: a tint of its meaning, never a button look. Always show the words; the dot
        // (see `dot`) or an icon makes the meaning readable without colour.
        neutral: "rounded-md bg-muted text-foreground",
        success: "rounded-md bg-success-soft text-success",
        warning: "rounded-md bg-warning-soft text-warning",
        destructive: "rounded-md bg-destructive-soft text-destructive",
        info: "rounded-md bg-info-soft text-info",
        // Count: a number next to a heading or a tab.
        count: "min-w-6 bg-muted px-1.5 text-foreground tabular-nums",
        // Tag: a category with no meaning in its colour (discipline, role, type).
        tag: "border-border text-muted-foreground",
        // Kept for shadcn compatibility; prefer the variants above.
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary-hover",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-border text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const STATUS = new Set(["neutral", "success", "warning", "destructive", "info"])

function Badge({
  className,
  variant = "neutral",
  asChild = false,
  dot,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean
    /** A leading dot in the status colour. On by default for status badges. */
    dot?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "span"
  const showDot = dot ?? STATUS.has(variant ?? "")

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {showDot && !asChild && (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      )}
      {children}
    </Comp>
  )
}

export { Badge, badgeVariants }
