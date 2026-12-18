import { expect, it } from "vitest";
import { formatPrice } from "./money";

it("formatea centavos en dólares con formato de Ecuador", () => {
  expect(formatPrice(1999).replace(/\s/g, "")).toBe("$19,99");
});
