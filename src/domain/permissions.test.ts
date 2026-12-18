import { describe, expect, it } from "vitest";
import { hasPermission, isStaff, parseRoles } from "./permissions";

describe("permisos", () => {
  it("el cliente no gestiona nada", () => {
    expect(hasPermission("customer", "order:read")).toBe(false);
    expect(isStaff("customer")).toBe(false);
  });
  it("soporte atiende tickets pero no toca productos ni ve costes", () => {
    expect(hasPermission("support", "ticket:reply")).toBe(true);
    expect(hasPermission("support", "product:update")).toBe(false);
    expect(hasPermission("support", "product:read_cost")).toBe(false);
    expect(hasPermission("support", "customer:set_role")).toBe(false);
  });
  it("admin puede todo", () => {
    expect(hasPermission("admin", "product:delete")).toBe(true);
    expect(hasPermission("admin", "metrics:read")).toBe(true);
  });
  it("roles desconocidos o vacíos cuentan como cliente", () => {
    expect(parseRoles(null)).toEqual(["customer"]);
    expect(parseRoles("superuser")).toEqual(["customer"]);
    expect(parseRoles("support,admin")).toEqual(["support", "admin"]);
  });
});
