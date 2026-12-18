import { cn } from "@/lib/cn";

const TONES = {
  neutral: "bg-stone-100 text-stone-700",
  info: "bg-sky-100 text-sky-900",
  warning: "bg-amber-100 text-amber-900",
  success: "bg-green-100 text-green-900",
  danger: "bg-red-100 text-red-900",
  brand: "bg-brand-soft text-brand-dark",
} as const;

export type BadgeTone = keyof typeof TONES;

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone])}>
      {children}
    </span>
  );
}
