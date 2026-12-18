/** "Perfume Árabe Nº 5" -> "perfume-arabe-n-5" */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** SKU legible a partir del slug y la variante: "perfume-arabe" + "100 ml" -> "PERFUME-ARABE-100-ML". */
export function makeSku(productSlug: string, variantName: string): string {
  const base = slugify(`${productSlug} ${variantName === "Estándar" ? "" : variantName}`);
  return base.toUpperCase().slice(0, 60);
}
