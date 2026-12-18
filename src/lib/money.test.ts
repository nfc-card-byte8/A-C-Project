import { expect, it } from "vitest";
import { formatPrice } from "./money";

it("formatea céntimos en euros con formato español", () => {
  expect(formatPrice(1999).replace(/\s/g, " ")).toBe("19,99 €");
});
