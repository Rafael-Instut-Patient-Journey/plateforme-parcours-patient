"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

import { paths } from "@/lib/paths";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";

/**
 * A trail that strays off the path and fades out, while the main path carries on to a stop:
 * this page isn't on the way, the way is still there. Same drawing family as the sign-in picture.
 */
function StrayPathPicture({ className }: { className?: string }) {
  const main = "M-10 150 C 50 150, 80 112, 130 104 S 210 80, 250 42";
  const stray = "M130 104 C 150 120, 168 140, 196 148";
  return (
    <svg viewBox="0 0 260 180" className={className} aria-hidden="true" focusable="false">
      <circle cx="200" cy="66" r="54" fill="currentColor" opacity="0.08" />
      <path d={main} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="10" strokeLinecap="round" />
      <path
        d={main}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <path
        d={stray}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <g fill="currentColor">
        <circle cx="210" cy="152" r="2.5" fillOpacity="0.35" />
        <circle cx="222" cy="155" r="2" fillOpacity="0.2" />
      </g>
      <g transform="translate(78 136) rotate(-20)" fill="currentColor" fillOpacity="0.45">
        <path d="M0 0 C -8 -10, -6 -22, 0 -28 C 6 -22, 8 -10, 0 0 Z" />
        <path d="M0 -6 C 10 -10, 16 -18, 18 -26 C 8 -24, 2 -16, 0 -6 Z" fillOpacity="0.7" />
      </g>
      <circle cx="130" cy="104" r="8" fill="var(--card)" stroke="currentColor" strokeWidth="2.5" />
      <g transform="translate(222 64)">
        <circle r="20" fill="currentColor" fillOpacity="0.16" />
        <circle r="12" fill="var(--card)" stroke="currentColor" strokeWidth="3" />
        <circle r="4.5" fill="currentColor" />
      </g>
    </svg>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  usePageTitle(t("notFound.title"));
  return (
    <div className="mx-auto grid w-full max-w-4xl items-center gap-8 py-4 md:grid-cols-2 md:gap-12 md:py-12">
      <StrayPathPicture className="order-2 h-auto w-full max-w-64 text-primary md:max-w-sm md:justify-self-end" />
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm font-semibold text-primary">{t("notFound.eyebrow")}</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("notFound.title")}</h1>
        <p className="mb-3 max-w-md text-lg leading-relaxed text-muted-foreground">{t("notFound.text")}</p>
        <Link href={paths.home} className={cn(buttonVariants({ size: "lg" }))}>
          <ArrowLeft aria-hidden="true" />
          {t("feedback.backHome")}
        </Link>
      </div>
    </div>
  );
}
