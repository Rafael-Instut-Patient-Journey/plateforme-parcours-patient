import type { ReactNode } from "react";

import { usePageTitle } from "../../lib/hooks/usePageTitle";

type Props = {
  title: string;
  /** The browser-tab title, when it must differ, e.g. to keep a patient's name out of history. */
  documentTitle?: string;
  children?: ReactNode;
};

/** Every page starts with this: its title (also used for the browser tab) and its main actions. */
export function PageHeader({ title, documentTitle, children }: Props) {
  usePageTitle(documentTitle ?? title);
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-[clamp(25px,2.6vw,34px)] leading-tight font-semibold tracking-tight">{title}</h1>
      {children && <div className="flex w-full flex-wrap items-center gap-2 max-sm:*:flex-1 sm:w-auto">{children}</div>}
    </div>
  );
}
