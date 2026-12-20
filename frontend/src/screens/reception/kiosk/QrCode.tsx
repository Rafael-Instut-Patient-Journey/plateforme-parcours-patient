import { useMemo } from "react";
import { encode } from "uqr";

/** A QR code drawn as one SVG path in the text colour, so it follows the theme's contrast. */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const { path, size } = useMemo(() => {
    // Medium error correction: still reads with a smudge or a reflection on the tablet's glass.
    const { data, size } = encode(value, { ecc: "M", border: 2 });
    let d = "";
    data.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) d += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { path: d, size };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={size} height={size} className="fill-card" />
      <path d={path} className="fill-foreground" />
    </svg>
  );
}
