/**
 * Roles y permisos. Se usan en Better Auth (plugin admin, control de acceso) y en los servicios
 * del servidor. Un permiso es recurso + acción.
 *
 * - customer: compra y gestiona su cuenta. No tiene permisos de gestión.
 * - support: atiende tickets, consulta pedidos y clientes, y puede marcar pedidos (p. ej. enviado).
 * - admin: todo.
 */

export const ROLES = ["customer", "support", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  customer: "Cliente",
  support: "Soporte",
  admin: "Administrador",
};

export const statements = {
  product: ["create", "update", "delete", "read_cost"],
  order: ["read", "update_status", "refund"],
  customer: ["read", "update", "ban", "set_role"],
  ticket: ["read", "reply", "assign", "update_status"],
  metrics: ["read"],
} as const;

type Statements = typeof statements;
export type Permission = { [K in keyof Statements]: `${K}:${Statements[K][number]}` }[keyof Statements];

const ALL = (Object.entries(statements) as [keyof Statements, readonly string[]][]).flatMap(([r, actions]) =>
  actions.map((a) => `${r}:${a}` as Permission),
);

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  customer: [],
  support: ["order:read", "order:update_status", "customer:read", "ticket:read", "ticket:reply", "ticket:assign", "ticket:update_status"],
  admin: ALL,
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Better Auth guarda el rol como texto (puede ser "a,b"). Cualquier rol desconocido cuenta como cliente. */
export function parseRoles(value: string | null | undefined): Role[] {
  const roles = (value ?? "").split(",").map((r) => r.trim()).filter(isRole);
  return roles.length ? roles : ["customer"];
}

export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  return parseRoles(role).some((r) => ROLE_PERMISSIONS[r].includes(permission));
}

export function isStaff(role: string | null | undefined): boolean {
  return parseRoles(role).some((r) => r !== "customer");
}
