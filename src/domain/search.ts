/**
 * Búsqueda, filtros y orden del catálogo, sin dependencias de base de datos ni de framework.
 *
 * El catálogo actual es pequeño (decenas de fichas), así que se filtra en memoria sobre un
 * índice cacheado. Cuando crezca a miles de fichas, esta misma interfaz puede resolverse en
 * PostgreSQL (tsvector/pg_trgm) sin cambiar las páginas.
 */

export type CatalogEntry = {
  slug: string;
  name: string;
  brand: string;
  categorySlug: string | null;
  categoryName: string | null;
  description: string;
  image: { url: string; alt: string } | null;
  fromPriceCents: number;
  compareAtPriceCents: number | null;
  inStock: boolean;
  /** Marcado como destacado en el panel de administración. */
  featured?: boolean;
  createdAt: string;
};

export const SORT_OPTIONS = {
  relevancia: "Más relevantes",
  "precio-asc": "Precio: menor a mayor",
  "precio-desc": "Precio: mayor a menor",
  nombre: "Nombre (A-Z)",
  nuevos: "Novedades",
} as const;

export type SortKey = keyof typeof SORT_OPTIONS;

export type CatalogQuery = {
  q: string;
  categoria: string | null;
  marcas: string[];
  minCents: number | null;
  maxCents: number | null;
  soloDisponibles: boolean;
  orden: SortKey;
  pagina: number;
};

export const PAGE_SIZE = 24;

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function all(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

/** Convierte "25" o "25,50" (dólares escritos por el cliente) en centavos. */
function dollarsToCents(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Lee los parámetros de la URL de forma tolerante: un valor raro nunca rompe la página. */
export function parseCatalogQuery(params: RawParams): CatalogQuery {
  const orden = first(params.orden);
  const pagina = Number.parseInt(first(params.pagina) ?? "1", 10);
  return {
    q: (first(params.q) ?? "").trim().slice(0, 100),
    categoria: first(params.categoria) || null,
    marcas: all(params.marca).slice(0, 20),
    minCents: dollarsToCents(first(params.min)),
    maxCents: dollarsToCents(first(params.max)),
    soloDisponibles: first(params.disponible) === "1",
    orden: orden && orden in SORT_OPTIONS ? (orden as SortKey) : "relevancia",
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
  };
}

/** Minúsculas y sin tildes, para que "crema" encuentre "Crema" y "pestanas" encuentre "pestañas". */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .trim();
}

/**
 * Puntuación de relevancia: cada palabra buscada debe aparecer en algún campo.
 * Pesa más una coincidencia en el nombre o la marca que en la descripción.
 * Devuelve 0 si alguna palabra no aparece.
 */
export function scoreEntry(entry: CatalogEntry, q: string): number {
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return 1;
  const name = normalize(entry.name);
  const brand = normalize(entry.brand);
  const category = normalize(entry.categoryName ?? "");
  const description = normalize(entry.description);

  let score = 0;
  for (const term of terms) {
    let best = 0;
    if (name.split(/\W+/).some((w) => w.startsWith(term))) best = 10;
    else if (name.includes(term)) best = 6;
    if (brand.includes(term)) best = Math.max(best, 8);
    if (category.includes(term)) best = Math.max(best, 4);
    if (description.includes(term)) best = Math.max(best, 2);
    if (best === 0) return 0;
    score += best;
  }
  return score;
}

export type CatalogResult = {
  items: CatalogEntry[];
  total: number;
  page: number;
  pageCount: number;
  /** Marcas presentes en los resultados antes de filtrar por marca, con su número de fichas. */
  brands: { name: string; count: number }[];
  /** Rango de precios de los resultados antes de filtrar por precio. */
  priceRange: { minCents: number; maxCents: number } | null;
};

export function searchCatalog(entries: readonly CatalogEntry[], query: CatalogQuery): CatalogResult {
  const scored = entries
    .filter((e) => !query.categoria || e.categorySlug === query.categoria)
    .filter((e) => !query.soloDisponibles || e.inStock)
    .map((entry) => ({ entry, score: scoreEntry(entry, query.q) }))
    .filter((r) => r.score > 0);

  const brandCounts = new Map<string, number>();
  for (const { entry } of scored) {
    if (entry.brand) brandCounts.set(entry.brand, (brandCounts.get(entry.brand) ?? 0) + 1);
  }
  const prices = scored.map((r) => r.entry.fromPriceCents);

  const wantedBrands = new Set(query.marcas.map(normalize));
  const filtered = scored
    .filter((r) => wantedBrands.size === 0 || wantedBrands.has(normalize(r.entry.brand)))
    .filter((r) => query.minCents === null || r.entry.fromPriceCents >= query.minCents)
    .filter((r) => query.maxCents === null || r.entry.fromPriceCents <= query.maxCents);

  const byName = (a: CatalogEntry, b: CatalogEntry) => a.name.localeCompare(b.name, "es");
  filtered.sort((a, b) => {
    switch (query.orden) {
      case "precio-asc":
        return a.entry.fromPriceCents - b.entry.fromPriceCents || byName(a.entry, b.entry);
      case "precio-desc":
        return b.entry.fromPriceCents - a.entry.fromPriceCents || byName(a.entry, b.entry);
      case "nombre":
        return byName(a.entry, b.entry);
      case "nuevos":
        return b.entry.createdAt.localeCompare(a.entry.createdAt) || byName(a.entry, b.entry);
      default:
        // Relevancia: con búsqueda, por puntuación; sin búsqueda, primero lo disponible.
        return (
          b.score - a.score ||
          Number(b.entry.inStock) - Number(a.entry.inStock) ||
          byName(a.entry, b.entry)
        );
    }
  });

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.pagina, pageCount);
  return {
    items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => r.entry),
    total,
    page,
    pageCount,
    brands: [...brandCounts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, "es")),
    priceRange: prices.length ? { minCents: Math.min(...prices), maxCents: Math.max(...prices) } : null,
  };
}

/** Construye la URL del catálogo cambiando solo los parámetros indicados (y volviendo a la página 1). */
export function catalogHref(query: CatalogQuery, changes: Partial<CatalogQuery>): string {
  const next = { ...query, pagina: 1, ...changes };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.categoria) params.set("categoria", next.categoria);
  for (const m of next.marcas) params.append("marca", m);
  if (next.minCents !== null) params.set("min", String(next.minCents / 100));
  if (next.maxCents !== null) params.set("max", String(next.maxCents / 100));
  if (next.soloDisponibles) params.set("disponible", "1");
  if (next.orden !== "relevancia") params.set("orden", next.orden);
  if (next.pagina > 1) params.set("pagina", String(next.pagina));
  const qs = params.toString();
  return qs ? `/productos?${qs}` : "/productos";
}
