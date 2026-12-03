"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"
import { cn } from "cn"

/**
 * Picking one answer or slot from a short set (a questionnaire scale, a time slot). Each chip
 * leads with a radio mark (an empty ring, filled once picked) so an answer never reads as an
 * action button; the picked chip is also tinted with a firm outline, never a button's solid fill.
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

function ChoiceChip({ className, children, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="choice-chip"
      className={cn(
        "group/choice-chip inline-flex min-h-11 items-center justify-start gap-2.5 text-left rounded-lg border border-border-strong bg-card pr-4 pl-3 text-[15px] font-medium text-foreground transition-colors outline-none",
        "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "data-[state=checked]:border-selected-border data-[state=checked]:bg-selected data-[state=checked]:font-semibold data-[state=checked]:text-selected-foreground data-[state=checked]:ring-1 data-[state=checked]:ring-selected-border",
        "disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        data-slot="choice-chip-mark"
        className="flex size-4.5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-muted-foreground bg-card transition-colors group-data-[state=checked]/choice-chip:border-selected-border"
      >
        <RadioGroupPrimitive.Indicator className="size-2 rounded-full bg-selected-border" />
      </span>
      {children}
    </RadioGroupPrimitive.Item>
  )
}

export { ChoiceChips, ChoiceChip }
