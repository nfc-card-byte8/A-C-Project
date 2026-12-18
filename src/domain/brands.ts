import { normalize, type CatalogEntry } from "./search";

/** "Victoria's Secret" → "victorias-secret". Estable y sin acentos, para URLs de marca. */
export function brandSlug(brand: string): string {
  return normalize(brand)
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type BrandSummary = { name: string; slug: string; count: number };

/** Marcas del catálogo con su número de productos, en orden alfabético. */
export function listBrands(entries: readonly CatalogEntry[]): BrandSummary[] {
  const map = new Map<string, BrandSummary>();
  for (const e of entries) {
    if (!e.brand) continue;
    const slug = brandSlug(e.brand);
    if (!slug) continue;
    const found = map.get(slug);
    if (found) found.count += 1;
    else map.set(slug, { name: e.brand, slug, count: 1 });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}
