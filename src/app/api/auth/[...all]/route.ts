import { toNextJsHandler } from "better-auth/next-js";
import { authConfigured } from "@/server/auth";
import { auth } from "@/server/auth/config";

const handler = toNextJsHandler(auth);
const notConfigured = () =>
  Response.json({ error: "Las cuentas de cliente todavía no están activadas." }, { status: 503 });

export const GET = authConfigured ? handler.GET : notConfigured;
export const POST = authConfigured ? handler.POST : notConfigured;
