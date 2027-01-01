import { describe, expect, it } from "vitest";
import { makeSku, slugify } from "./slug";

describe("slugify", () => {
  it("quita acentos y símbolos", () => {
    expect(slugify("Perfume Árabe Nº 5 — Edición ñandú")).toBe("perfume-arabe-n-5-edicion-nandu");
    expect(slugify("  --Hola--  ")).toBe("hola");
  });
  it("SKU en mayúsculas sin la variante estándar", () => {
    expect(makeSku("khamrah-edp", "100 ml")).toBe("KHAMRAH-EDP-100-ML");
    expect(makeSku("khamrah-edp", "Estándar")).toBe("KHAMRAH-EDP");
  });
});
