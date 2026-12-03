/**
 * The sign-in illustration: two paths, a person's and their care team's, come from different
 * places, meet, and go on together as one wider trail with stops along it. Same drawing family as
 * the patient home's care path (rounded strokes, dotted trail, sprigs, soft fills), drawn in
 * currentColor and token colours so it follows the theme.
 *
 * On first paint the trails draw themselves in once (about 1.6s) and the stops settle. The
 * animation is decorative only: the resting frame is the finished drawing, and under
 * prefers-reduced-motion nothing moves.
 */

const PATIENT = "M-20 470 C 60 470, 110 406, 168 378 S 226 338, 252 328";
const TEAM = "M-20 256 C 56 256, 104 292, 166 308 S 228 322, 252 328";
const TOGETHER = "M252 328 C 300 310, 334 274, 384 254 S 466 206, 500 186 S 556 156, 600 144";
const JOINING = "M352 520 C 352 430, 368 300, 384 254";

const SPRIGS: [number, number, number, number][] = [
  // x, y, rotation, scale
  [118, 434, -24, 1],
  [92, 262, 18, 0.8],
  [302, 342, 16, 1.1],
  [442, 242, -12, 1],
  [548, 188, 14, 0.85],
  [214, 296, -30, 0.75],
];

const STYLE = `
.cj-draw { stroke-dasharray: 1 1; animation: cj-draw 0.9s cubic-bezier(.4,0,.2,1) backwards; }
.cj-draw-2 { animation-delay: .7s; }
.cj-draw-3 { animation-delay: 1.05s; animation-duration: .6s; }
.cj-pop { transform-box: fill-box; transform-origin: center; animation: cj-pop .5s cubic-bezier(.2,.8,.2,1) backwards; }
@keyframes cj-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes cj-pop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .cj-draw, .cj-pop { animation: none; } }
`;

function Trail({ d, width, mask, opacity = 0.32 }: { d: string; width: number; mask: string; opacity?: number }) {
  return (
    <g mask={`url(#${mask})`}>
      <path d={d} fill="none" stroke="currentColor" strokeOpacity={opacity} strokeWidth={width} strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
    </g>
  );
}

/** A reveal mask: a wide stroke along the trail that the animation unrolls. */
function Reveal({ id, d, className }: { id: string; d: string; className: string }) {
  return (
    <mask id={id} maskUnits="userSpaceOnUse" x="-40" y="-40" width="680" height="600">
      <path
        className={className}
        d={d}
        pathLength={1}
        fill="none"
        stroke="#fff"
        strokeWidth="40"
        strokeLinecap="round"
      />
    </mask>
  );
}

function Stop({ x, y, delay, variant }: { x: number; y: number; delay: number; variant: "done" | "next" }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="cj-pop" style={{ animationDelay: `${delay}s` }}>
        <circle
          r="11"
          fill={variant === "done" ? "currentColor" : "var(--card)"}
          stroke="currentColor"
          strokeOpacity={variant === "done" ? 1 : 0.5}
          strokeWidth="3"
        />
        {variant === "done" && (
          <path d="M-4.5 0 l3 3 l6 -6" fill="none" stroke="var(--card)" strokeWidth="2.6" strokeLinecap="round" />
        )}
      </g>
    </g>
  );
}

export function ConvergingPaths({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 480"
      className={className}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <style>{STYLE}</style>
      <defs>
        <Reveal id="cj-m-patient" d={PATIENT} className="cj-draw" />
        <Reveal id="cj-m-team" d={TEAM} className="cj-draw" />
        <Reveal id="cj-m-together" d={TOGETHER} className="cj-draw cj-draw-2" />
        <Reveal id="cj-m-joining" d={JOINING} className="cj-draw cj-draw-3" />
      </defs>

      {/* Soft ground. */}
      <g fill="currentColor">
        <circle cx="470" cy="172" r="116" opacity="0.07" />
        <circle cx="120" cy="442" r="92" opacity="0.08" />
        <path d="M-20 520 C 120 420, 300 450, 420 390 S 560 340, 600 350 L 600 520 Z" opacity="0.06" />
      </g>

      <Trail d={JOINING} width={6} mask="cj-m-joining" opacity={0.22} />
      <Trail d={PATIENT} width={8} mask="cj-m-patient" />
      <Trail d={TEAM} width={8} mask="cj-m-team" />
      <Trail d={TOGETHER} width={16} mask="cj-m-together" opacity={0.3} />

      {SPRIGS.map(([x, y, r, s], index) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
          <g
            className="cj-pop"
            style={{ animationDelay: `${0.5 + index * 0.12}s` }}
            fill="currentColor"
            fillOpacity="0.45"
          >
            <path d="M0 0 C -8 -10, -6 -22, 0 -28 C 6 -22, 8 -10, 0 0 Z" />
            <path d="M0 -6 C 10 -10, 16 -18, 18 -26 C 8 -24, 2 -16, 0 -6 Z" fillOpacity="0.7" />
          </g>
        </g>
      ))}

      {/* Where they start: a person, and the people who will care for them. */}
      <g transform="translate(150 389)">
        <g className="cj-pop" style={{ animationDelay: "0.2s" }}>
          <circle r="9" fill="var(--card)" stroke="currentColor" strokeWidth="2.5" />
          <circle r="3" fill="currentColor" />
        </g>
      </g>
      <g transform="translate(146 304)">
        <g className="cj-pop" style={{ animationDelay: "0.3s" }}>
          <circle r="9" fill="var(--card)" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="-2.6" r="2.4" fill="currentColor" />
          <circle cx="2.6" r="2.4" fill="currentColor" fillOpacity="0.55" />
        </g>
      </g>

      {/* Where they meet: two dots side by side, held in a soft halo. */}
      <g transform="translate(252 328)">
        <g className="cj-pop" style={{ animationDelay: "0.75s" }}>
          <circle r="30" fill="currentColor" fillOpacity="0.14" />
          <circle r="17" fill="var(--card)" stroke="currentColor" strokeWidth="3" />
          <circle cx="-4.5" r="4.5" fill="currentColor" />
          <circle cx="4.5" r="4.5" fill="currentColor" fillOpacity="0.55" />
        </g>
      </g>

      <Stop x={384} y={254} delay={1.15} variant="done" />
      <Stop x={500} y={186} delay={1.35} variant="next" />
    </svg>
  );
}
