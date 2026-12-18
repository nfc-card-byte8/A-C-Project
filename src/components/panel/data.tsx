import Link from "next/link";
import Form from "next/form";
import { cn } from "@/lib/cn";
import { buttonClass, focusRing, inputClass } from "../ui/styles";

/** Tabla con desplazamiento horizontal en móvil y cabecera accesible. */
export function DataTable({ caption, head, children }: { caption: string; head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-600">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;
}

/** Pestañas de filtro como enlaces (por ejemplo, estados de pedido con su contador). */
export function FilterTabs({ tabs }: { tabs: { href: string; label: string; count?: number; active: boolean }[] }) {
  return (
    <nav aria-label="Filtros" className="-mx-4 mb-4 overflow-x-auto px-4">
      <ul className="flex gap-1">
        {tabs.map((t) => (
          <li key={t.href} className="shrink-0">
            <Link
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm",
                t.active ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400",
                focusRing,
              )}
            >
              {t.label}
              {t.count !== undefined && <span className={cn("text-xs", t.active ? "text-stone-300" : "text-stone-500")}>{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Buscador GET de las listas del panel; conserva los demás filtros como campos ocultos. */
export function ListSearch({ action, placeholder, defaultValue, hidden = {} }: { action: string; placeholder: string; defaultValue?: string; hidden?: Record<string, string | undefined> }) {
  return (
    <Form action={action} className="mb-4 flex gap-2" role="search">
      {Object.entries(hidden).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <label htmlFor="panel-q" className="sr-only">
        Buscar
      </label>
      <input id="panel-q" name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} className={cn(inputClass, "max-w-md")} />
      <button type="submit" className={buttonClass("secondary")}>
        Buscar
      </button>
    </Form>
  );
}

export function Pager({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between text-sm">
      <p className="text-stone-600">
        Página {page} de {pages} · {total} resultados
      </p>
      <div className="flex gap-2">
        {page > 1 && (
          <Link href={hrefFor(page - 1)} className={buttonClass("secondary")}>
            Anterior
          </Link>
        )}
        {page < pages && (
          <Link href={hrefFor(page + 1)} className={buttonClass("secondary")}>
            Siguiente
          </Link>
        )}
      </div>
    </nav>
  );
}

/** Construye una URL con parámetros, omitiendo los vacíos. */
export function withParams(path: string, params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

export function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}
