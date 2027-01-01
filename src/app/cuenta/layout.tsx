import type { Metadata } from "next";
import { PanelLayout } from "@/components/panel/panel-layout";

export const metadata: Metadata = { title: { default: "Mi cuenta", template: "%s · Mi cuenta" }, robots: { index: false } };

const NAV = [
  { href: "/cuenta", label: "Mis datos", icon: "user" as const, exact: true },
  { href: "/cuenta/pedidos", label: "Mis pedidos", icon: "receipt" as const },
  { href: "/cuenta/deseos", label: "Lista de deseos", icon: "heart" as const },
  { href: "/cuenta/direcciones", label: "Direcciones", icon: "box" as const },
  { href: "/cuenta/soporte", label: "Soporte", icon: "chat" as const },
  { href: "/cuenta/seguridad", label: "Contraseña", icon: "user" as const },
];

/** El layout es estático; cada página comprueba la sesión dentro de su Suspense. */
export default function AccountLayout({ children }: LayoutProps<"/cuenta">) {
  return (
    <PanelLayout title="Mi cuenta" nav={NAV} navLabel="Secciones de mi cuenta">
      {children}
    </PanelLayout>
  );
}
