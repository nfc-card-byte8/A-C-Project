import { formatPrice } from "@/lib/money";
import { cn } from "@/lib/cn";

type Props = { cents: number; compareAtCents?: number | null; from?: boolean; className?: string; badge?: boolean };

export function savingsPercent(cents: number, compareAtCents?: number | null) {
  if (compareAtCents == null || compareAtCents <= cents) return 0;
  return Math.round((1 - cents / compareAtCents) * 100);
}

/** Precio con el precio anterior tachado y el porcentaje de ahorro cuando hay oferta. */
export function Price({ cents, compareAtCents, from, className, badge = true }: Props) {
  const savings = savingsPercent(cents, compareAtCents);
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <span className={cn("font-semibold tabular-nums", savings > 0 && "text-brand")}>
        {from && <span className="font-normal text-ink-soft">Desde </span>}
        {formatPrice(cents)}
      </span>
      {savings > 0 && (
        <>
          <s className="text-[0.85em] text-ink-soft/80 tabular-nums">
            <span className="sr-only">Antes </span>
            {formatPrice(compareAtCents!)}
          </s>
          {badge && <span className="text-[0.8em] font-semibold text-brand">Ahorras {savings} %</span>}
        </>
      )}
    </span>
  );
}
