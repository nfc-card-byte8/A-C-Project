"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { BoxIcon, ChartIcon, ChatIcon, HeartIcon, ReceiptIcon, StarIcon, UsersIcon, UserIcon } from "../ui/icons";
import { focusRing } from "../ui/styles";

const ICONS = { chart: ChartIcon, box: BoxIcon, receipt: ReceiptIcon, users: UsersIcon, chat: ChatIcon, user: UserIcon, heart: HeartIcon, star: StarIcon };

export type PanelNavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

/**
 * Navegación de los paneles: barra lateral en escritorio y pestañas desplazables en móvil.
 */
export function PanelNav({ items, label }: { items: PanelNavItem[]; label: string }) {
  return <PanelNavLinks items={items} label={label} pathname={usePathname()} />;
}

/** Versión sin ruta activa: se usa de fallback mientras se conoce la URL (rutas dinámicas). */
export function PanelNavLinks({ items, label, pathname }: { items: PanelNavItem[]; label: string; pathname: string }) {
  return (
    <nav aria-label={label}>
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 whitespace-nowrap rounded-md px-3 text-sm",
                  active ? "bg-brand text-white" : "text-ink-soft hover:bg-mist",
                  focusRing,
                )}
              >
                <Icon />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
