import { describe, expect, it } from "vitest";
import { brandSlug, listBrands } from "./brands";
import type { CatalogEntry } from "./search";

const entry = (brand: string): CatalogEntry => ({ brand } as unknown as CatalogEntry);

describe("brandSlug", () => {
  it("quita acentos, apóstrofos y símbolos", () => {
    expect(brandSlug("Victoria's Secret")).toBe("victorias-secret");
    expect(brandSlug("Dr. Althea")).toBe("dr-althea");
    expect(brandSlug("  Lancôme  ")).toBe("lancome");
  });
});

describe("listBrands", () => {
  it("agrupa por marca, cuenta productos y ordena alfabéticamente", () => {
    const brands = listBrands([entry("Lattafa"), entry("Armaf"), entry("Lattafa"), entry("")]);
    expect(brands).toEqual([
      { name: "Armaf", slug: "armaf", count: 1 },
      { name: "Lattafa", slug: "lattafa", count: 2 },
    ]);
  });
});
