import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveAuthSecret } from "./auth-secret";

const databaseUrl = "postgres://u:clave@host/db";
const valid = "x".repeat(44);

describe("secreto de las cuentas", () => {
  afterEach(() => vi.restoreAllMocks());

  it("usa la clave configurada, sin espacios sobrantes", () => {
    expect(resolveAuthSecret({ secret: ` ${valid}\n`, vercelEnv: "preview", databaseUrl })).toBe(valid);
  });
  it("en pruebas, sin clave o con una corta, deriva una estable y distinta por base de datos", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const derived = resolveAuthSecret({ vercelEnv: "preview", databaseUrl });
    expect(derived!.length).toBeGreaterThanOrEqual(32);
    expect(resolveAuthSecret({ secret: "corta", vercelEnv: "preview", databaseUrl })).toBe(derived);
    expect(resolveAuthSecret({ vercelEnv: "preview", databaseUrl: `${databaseUrl}2` })).not.toBe(derived);
    expect(log).toHaveBeenCalledOnce();
  });
  it("en producción no deriva nada", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(resolveAuthSecret({ vercelEnv: "production", databaseUrl })).toBeUndefined();
    expect(resolveAuthSecret({ secret: "corta", vercelEnv: "production", databaseUrl })).toBeUndefined();
  });
});
