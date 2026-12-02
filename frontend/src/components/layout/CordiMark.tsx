import { cn } from "cn";

/**
 * The Cordi mark: an open circle, a care team around the person, with the person as the dot
 * it leans towards. Drawn in currentColor so it takes the brand colour wherever it sits.
 */
export function CordiMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={cn("shrink-0 text-brand", className)}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path d="M21.6 10.4a8 8 0 1 0 0 11.2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="18.2" cy="16" r="2.6" fill="#fff" />
    </svg>
  );
}
