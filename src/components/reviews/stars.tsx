import { cn } from "@/lib/cn";
import { StarIcon } from "../ui/icons";

/** Estrellas de valoración (solo lectura). El texto accesible da la cifra exacta. */
export function Stars({ value, size = 16, className }: { value: number; size?: number; className?: string }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-brand", className)} role="img" aria-label={`${value.toFixed(1).replace(".", ",")} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
          <StarIcon width={size} height={size} className="absolute inset-0 text-line" fill="currentColor" stroke="none" />
          {rounded >= i - 0.5 && (
            <span className="absolute inset-0 overflow-hidden" style={{ width: rounded >= i ? size : size / 2 }}>
              <StarIcon width={size} height={size} fill="currentColor" stroke="none" />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
