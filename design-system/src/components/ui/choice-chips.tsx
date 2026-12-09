"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"
import { cn } from "cn"

/**
 * Picking one answer or slot from a short set (a questionnaire scale, a time slot). The picked
 * chip is tinted with a firm outline: a selection, never a button's solid fill.
 * Keyboard: arrow keys move between chips, as in any radio group.
 */
function ChoiceChips({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="choice-chips"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  )
}

function ChoiceChip({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="choice-chip"
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-lg border border-border-strong bg-card px-4 text-[15px] font-medium text-foreground transition-colors outline-none",
        "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "data-[state=checked]:border-selected-border data-[state=checked]:bg-selected data-[state=checked]:font-semibold data-[state=checked]:text-selected-foreground data-[state=checked]:ring-1 data-[state=checked]:ring-selected-border",
        "disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { ChoiceChips, ChoiceChip }
