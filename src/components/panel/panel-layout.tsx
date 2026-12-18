import { Suspense } from "react";
import { PanelNav, PanelNavLinks, type PanelNavItem } from "./panel-nav";

/** Estructura común de /cuenta, /admin y /soporte. */
export function PanelLayout({
  title,
  badge,
  nav,
  navLabel,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  nav: PanelNavItem[];
  navLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:gap-10">
      <aside className="min-w-0 lg:sticky lg:top-32 lg:self-start">
        <div className="mb-3 flex items-center gap-2">
          <p className="font-semibold">{title}</p>
          {badge}
        </div>
        <Suspense fallback={<PanelNavLinks items={nav} label={navLabel} pathname="" />}>
          <PanelNav items={nav} label={navLabel} />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-medium">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-white p-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-stone-300 bg-white p-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-ink-soft">{children}</div>}
    </div>
  );
}
