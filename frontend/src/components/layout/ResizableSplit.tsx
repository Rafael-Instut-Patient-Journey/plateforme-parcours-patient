import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

import { useMediaQuery } from "../../lib/hooks/useMediaQuery";

type Props = {
  /** Names the saved width, so each page remembers its own (per browser). */
  id: string;
  /** The two parts, in reading order. Alternatively pass `side` and `main`. */
  children?: [ReactNode, ReactNode];
  side?: ReactNode;
  main?: ReactNode;
  /** Which part is the side panel when using `children`: the first (left) or the second (right). */
  sidePosition?: "left" | "right";
  /** Starting width of the side panel, in percent of the row. */
  defaultSide?: number;
  /** Space on each side of the handle, as a Tailwind margin class. */
  gutter?: string;
  className?: string;
};

function savedLayout(id: string): Record<string, number> | undefined {
  try {
    const raw = localStorage.getItem(`rafael.split.${id}`);
    return raw ? (JSON.parse(raw) as Record<string, number>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A side panel and the main content sharing a row, with a handle between them to drag (or move
 * with the arrow keys) to give either more room. The width is remembered per browser. Below
 * the laptop breakpoint the two simply stack.
 */
export function ResizableSplit({
  id,
  children,
  side: sideProp,
  main: mainProp,
  sidePosition = "left",
  defaultSide = 26,
  gutter = "mx-2",
  className,
}: Props) {
  const { t } = useTranslation();
  const wide = useMediaQuery("(min-width: 1024px)");
  const right = sidePosition === "right";
  const side = children ? children[right ? 1 : 0] : sideProp;
  const main = children ? children[right ? 0 : 1] : mainProp;

  if (!wide) {
    // Stacked in reading order.
    return (
      <div className={`flex flex-col gap-8 *:w-full ${className ?? ""}`}>
        {right ? main : side}
        {right ? side : main}
      </div>
    );
  }
  const sidePanel = (
    <ResizablePanel
      id="side"
      defaultSize={`${defaultSide}`}
      minSize={240}
      maxSize="50"
      className="flex min-h-0 flex-col"
    >
      {side}
    </ResizablePanel>
  );
  const mainPanel = (
    <ResizablePanel id="main" minSize="40" className="flex min-h-0 min-w-0 flex-col">
      {main}
    </ResizablePanel>
  );
  const handle = (
    <ResizableHandle withHandle className={`self-stretch ${gutter}`} aria-label={t("shell.resizePanel")} />
  );
  return (
    <ResizablePanelGroup
      orientation="horizontal"
      className={className}
      defaultLayout={savedLayout(id)}
      onLayoutChanged={(layout) => {
        try {
          localStorage.setItem(`rafael.split.${id}`, JSON.stringify(layout));
        } catch {
          // Storage blocked: the width lasts until the page reloads.
        }
      }}
    >
      {right ? mainPanel : sidePanel}
      {handle}
      {right ? sidePanel : mainPanel}
    </ResizablePanelGroup>
  );
}
