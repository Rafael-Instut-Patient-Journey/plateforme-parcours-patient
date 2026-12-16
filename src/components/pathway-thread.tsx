import { cn } from "cn"

/**
 * Le fil du parcours : une ligne et trois nœuds, les trois temps de mesure
 * d'Engagement (bilan initial, suivi, bilan final). Signature visuelle de
 * la connexion ; décoratif, donc masqué aux lecteurs d'écran.
 */
export function PathwayThread({ labels, className }: { labels: [string, string, string]; className?: string }) {
  const knots = [
    { x: 70, y: 214 },
    { x: 250, y: 150 },
    { x: 430, y: 96 },
  ]
  return (
    <svg viewBox="0 0 500 300" aria-hidden="true" className={cn("w-full", className)}>
      <path
        d="M0 252 C 40 236, 52 220, 70 214 S 170 176, 250 150 S 370 120, 430 96 S 485 64, 500 58"
        fill="none"
        stroke="var(--primary)"
        strokeOpacity="0.9"
        strokeWidth="2.25"
        strokeLinecap="round"
        className="thread-draw"
        style={{ ["--path-length" as string]: "620" }}
      />
      {knots.map((k, i) => (
        <g key={i} className="rise" style={{ animationDelay: `${700 + i * 260}ms` }}>
          <circle cx={k.x} cy={k.y} r="11" fill="var(--background)" stroke="var(--primary)" strokeWidth="2.25" />
          <circle cx={k.x} cy={k.y} r="4.5" fill="var(--primary)" />
          <text
            x={k.x}
            y={k.y + 36}
            textAnchor="middle"
            fill="var(--foreground)"
            style={{ font: "600 14px var(--font-inter), system-ui, sans-serif" }}
          >
            {labels[i]}
          </text>
        </g>
      ))}
    </svg>
  )
}
