import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unitarias: pnpm test. Integración contra PostgreSQL (necesita DATABASE_URL migrada): pnpm test:integration
const integration = process.env.VITEST_INTEGRATION === "1";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: integration
    ? { include: ["src/**/*.int.test.ts"], fileParallelism: false, testTimeout: 30_000, setupFiles: ["dotenv/config"] }
    : { include: ["src/**/*.test.ts"], exclude: ["src/**/*.int.test.ts", "node_modules/**"] },
});
