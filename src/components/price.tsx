import { formatPrice } from "@/lib/money";
import { cn } from "@/lib/cn";

type Props = { cents: number; compareAtCents?: number | null; from?: boolean; className?: string };

/** Precio con precio anterior tachado y porcentaje de descuento cuando lo hay. */
export function Price({ cents, compareAtCents, from, className }: Props) {
  const onSale = compareAtCents != null && compareAtCents > cents;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <span className={cn("font-semibold", onSale && "text-brand")}>
        {from && <span className="font-normal text-stone-500">Desde </span>}
        {formatPrice(cents)}
      </span>
      {onSale && (
        <>
          <s className="text-sm text-stone-400">
            <span className="sr-only">Antes </span>
            {formatPrice(compareAtCents)}
          </s>
          <span className="rounded bg-brand-soft px-1.5 text-xs font-semibold text-brand-dark">
            -{Math.round((1 - cents / compareAtCents) * 100)} %
          </span>
        </>
      )}
    </span>
  );
}
