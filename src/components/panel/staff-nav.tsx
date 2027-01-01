import { Suspense } from "react";
import { hasPermission, type Permission } from "@/domain/permissions";
import { getCurrentUser } from "@/server/auth";
import { Badge } from "../ui/badge";
import { PanelNav, PanelNavLinks, type PanelNavItem } from "./panel-nav";

const ITEMS: (PanelNavItem & { permission: Permission })[] = [
  { href: "/admin", label: "Resumen", icon: "chart", exact: true, permission: "metrics:read" },
  { href: "/admin/pedidos", label: "Pedidos", icon: "receipt", permission: "order:read" },
  { href: "/admin/productos", label: "Productos", icon: "box", permission: "product:update" },
  { href: "/admin/clientes", label: "Clientes", icon: "users", permission: "customer:read" },
  { href: "/admin/resenas", label: "Reseñas", icon: "star", permission: "product:update" },
  { href: "/soporte", label: "Soporte", icon: "chat", permission: "ticket:read" },
];

async function Nav() {
  const user = await getCurrentUser();
  const items = ITEMS.filter((i) => user?.roles.some((r) => hasPermission(r, i.permission)));
  const role = user?.roles.includes("admin") ? "Administrador" : user?.roles.includes("support") ? "Soporte" : null;
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <p className="font-semibold">Panel del equipo</p>
        {role && <Badge tone="brand">{role}</Badge>}
      </div>
      <Suspense fallback={<PanelNavLinks items={items} label="Panel del equipo" pathname="" />}>
        <PanelNav items={items} label="Panel del equipo" />
      </Suspense>
    </>
  );
}

/**
 * Navegación común de /admin y /soporte: cada persona ve solo las secciones que su rol permite.
 * Las páginas vuelven a comprobar el permiso en el servidor; esto es solo para no mostrar enlaces inútiles.
 */
export function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:gap-10">
      <aside className="min-w-0 lg:sticky lg:top-32 lg:self-start">
        <Suspense fallback={<div className="h-48 animate-pulse rounded-md bg-stone-200" />}>
          <Nav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
