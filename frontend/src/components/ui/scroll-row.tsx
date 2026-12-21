"use client"

import * as React from "react"
import { cn } from "cn"

/**
 * Content wider than its place that scrolls sideways (tabs on a phone, a wide table). No scrollbar:
 * the side with more to see fades out, and the fade goes once that end is reached. When `follow`
 * changes, the chosen tab or current link slides into view.
 */
function ScrollRow({
  className,
  children,
  follow,
  keyboard = false,
  ...props
}: React.ComponentProps<"div"> & {
  follow?: string
  /** For content with nothing to focus in it (a table): the arrow keys can scroll it. */
  keyboard?: boolean
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [more, setMore] = React.useState({ before: false, after: false })

  React.useEffect(() => {
    const row = ref.current
    if (!row) return
    const update = () => {
      const before = row.scrollLeft > 1
      const after = row.scrollLeft < row.scrollWidth - row.clientWidth - 1
      setMore((now) => (now.before === before && now.after === after ? now : { before, after }))
    }
    update()
    row.addEventListener("scroll", update, { passive: true })
    // The content too: a table grows when its rows load, without its place changing size.
    const sizes = new ResizeObserver(update)
    sizes.observe(row)
    for (const child of row.children) sizes.observe(child)
    return () => {
      row.removeEventListener("scroll", update)
      sizes.disconnect()
    }
  }, [])

  React.useEffect(() => {
    const row = ref.current
    const chosen = row?.querySelector<HTMLElement>("[aria-selected=true], [aria-current=page]")
    if (!row || !chosen) return
    row.scrollTo?.({ left: chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2 })
  }, [follow])

  return (
    <div
      ref={ref}
      data-slot="scroll-row"
      data-before={more.before || undefined}
      data-after={more.after || undefined}
      tabIndex={keyboard && (more.before || more.after) ? 0 : undefined}
      className={cn(
        "relative overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden",
        "data-after:mask-r-from-[calc(100%-3rem)] data-before:mask-l-from-[calc(100%-3rem)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export { ScrollRow }
