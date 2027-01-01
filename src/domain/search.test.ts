import { describe, expect, it } from "vitest";
import { type CatalogEntry, catalogHref, normalize, parseCatalogQuery, searchCatalog } from "./search";

function entry(partial: Partial<CatalogEntry> & { slug: string }): CatalogEntry {
  return {
    name: partial.slug,
    brand: "",
    categorySlug: "perfumeria",
    categoryName: "Perfumería",
    description: "",
    image: null,
    fromPriceCents: 1000,
    compareAtPriceCents: null,
    inStock: true,
    createdAt: "2026-12-18T00:00:00Z",
    ...partial,
  };
}

const catalog = [
  entry({ slug: "khamrah", name: "Khamrah EDP", brand: "Lattafa", fromPriceCents: 4500 }),
  entry({ slug: "asad", name: "Asad EDP", brand: "Lattafa", fromPriceCents: 3200, inStock: false }),
  entry({
    slug: "suero",
    name: "Suero de crecimiento de pestañas",
    brand: "SHYUAJIE",
    categorySlug: "maquillaje",
    categoryName: "Maquillaje",
    fromPriceCents: 700,
  }),
  entry({ slug: "levis", name: "Cinch Baggy", brand: "Levi’s", categorySlug: "moda", fromPriceCents: 6000 }),
];

const base = parseCatalogQuery({});

describe("normalize", () => {
  it("quita tildes, eñes y apóstrofos", () => {
    expect(normalize("Pestañas Perfumería Levi’s")).toBe("pestanas perfumeria levis");
  });
});

describe("parseCatalogQuery", () => {
  it("usa valores por defecto con parámetros vacíos o raros", () => {
    expect(parseCatalogQuery({ orden: "hack", pagina: "-3", min: "abc" })).toMatchObject({
      orden: "relevancia",
      pagina: 1,
      minCents: null,
    });
  });

  it("convierte dólares a centavos y acepta varias marcas", () => {
    const q = parseCatalogQuery({ min: "10,5", max: "40", marca: ["Lattafa", "Armaf"], disponible: "1" });
    expect(q).toMatchObject({ minCents: 1050, maxCents: 4000, marcas: ["Lattafa", "Armaf"], soloDisponibles: true });
  });
});

describe("searchCatalog", () => {
  it("encuentra sin tildes y por marca", () => {
    expect(searchCatalog(catalog, { ...base, q: "pestanas" }).items.map((e) => e.slug)).toEqual(["suero"]);
    expect(searchCatalog(catalog, { ...base, q: "levis" }).items.map((e) => e.slug)).toEqual(["levis"]);
  });

  it("exige que aparezcan todas las palabras", () => {
    expect(searchCatalog(catalog, { ...base, q: "lattafa asad" }).items.map((e) => e.slug)).toEqual(["asad"]);
  });

  it("filtra por categoría, marca, precio y disponibilidad", () => {
    const r = searchCatalog(catalog, {
      ...base,
      categoria: "perfumeria",
      marcas: ["lattafa"],
      maxCents: 4000,
    });
    expect(r.items.map((e) => e.slug)).toEqual(["asad"]);
    expect(searchCatalog(catalog, { ...base, soloDisponibles: true }).total).toBe(3);
  });

  it("calcula marcas y rango de precios antes de aplicar esos filtros", () => {
    const r = searchCatalog(catalog, { ...base, categoria: "perfumeria", marcas: ["Nadie"] });
    expect(r.total).toBe(0);
    expect(r.brands).toEqual([{ name: "Lattafa", count: 2 }]);
    expect(r.priceRange).toEqual({ minCents: 3200, maxCents: 4500 });
  });

  it("ordena por precio y pone lo agotado al final por defecto", () => {
    expect(searchCatalog(catalog, { ...base, orden: "precio-asc" }).items[0].slug).toBe("suero");
    expect(searchCatalog(catalog, base).items.at(-1)?.slug).toBe("asad");
  });
});

describe("catalogHref", () => {
  it("vuelve a la página 1 y omite valores por defecto", () => {
    const q = { ...base, q: "edp", pagina: 3 };
    expect(catalogHref(q, { orden: "precio-asc" })).toBe("/productos?q=edp&orden=precio-asc");
    expect(catalogHref(base, {})).toBe("/productos");
  });
});
