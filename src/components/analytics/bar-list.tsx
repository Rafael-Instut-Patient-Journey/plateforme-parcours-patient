/**
 * A labelled horizontal bar list: one series, one colour, every value written
 * next to its bar (the list doubles as the table view).
 */
export function BarList({
  title,
  items,
  unit,
}: {
  title: string;
  items: { key: string; label: string; value: number }[];
  unit?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <figure className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li
            key={item.key}
            className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3"
          >
            <span className="truncate text-sm" title={item.label}>
              {item.label}
            </span>
            <span className="bg-muted h-2.5 overflow-hidden rounded-full" aria-hidden>
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${(item.value / max) * 100}%`,
                  background: "var(--chart-1)",
                }}
              />
            </span>
            <span className="text-sm font-medium tabular-nums">
              {item.value}
              {unit ? <span className="text-muted-foreground font-normal"> {unit}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
