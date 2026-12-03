"use client"

import * as React from "react"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"
import { cn } from "cn"

/**
 * Switching between views of the same content ("Mes tâches / Tâches confiées", this week /
 * next week). One option is always chosen; the chosen segment lifts on a tinted track. It is
 * never filled like a button, so it can't be mistaken for an action.
 */
function Segmented({
  className,
  onValueChange,
  ...rest
}: Omit<React.ComponentProps<"div">, "defaultValue" | "dir"> & {
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="segmented"
      type="single"
      // A segmented control can't be emptied: clicking the chosen segment keeps it chosen.
      onValueChange={(value: string) => value && onValueChange(value)}
      className={cn("inline-flex w-fit items-center gap-0.5 rounded-lg bg-muted p-[3px]", className)}
      {...rest}
    />
  )
}

function SegmentedItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="segmented-item"
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none",
        "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-raised",
        "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

export { Segmented, SegmentedItem }
