import Link from "next/link";
import { getCurrentUser } from "@/server/auth";
import { UserIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

const linkClass = `flex h-11 items-center gap-2 rounded-full px-3 text-sm hover:bg-stone-100 ${focusRing}`;

/** Enlace a la cuenta sin datos de sesión (estático, para el fallback de Suspense). */
export function AccountLinkShell({ name }: { name?: string | null }) {
  return (
    <Link href="/cuenta" className={linkClass}>
      <UserIcon />
      <span className="hidden max-w-32 truncate sm:inline">{name ? `Hola, ${name.split(" ")[0]}` : "Mi cuenta"}</span>
      <span className="sr-only sm:hidden">Mi cuenta</span>
    </Link>
  );
}

/** Lee la sesión (va dentro de Suspense): saludo al cliente y acceso a los paneles del equipo. */
export async function AccountLink() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/entrar" className={linkClass}>
        <UserIcon />
        <span className="hidden sm:inline">Entrar</span>
        <span className="sr-only sm:hidden">Entrar o crear cuenta</span>
      </Link>
    );
  }
  const panel = user.roles.includes("admin") ? "/admin" : user.roles.includes("support") ? "/soporte" : null;
  return (
    <>
      {panel && (
        <Link
          href={panel}
          className={`hidden h-11 items-center rounded-full px-3 text-sm font-medium text-brand ring-1 ring-brand/30 hover:bg-brand-soft md:flex ${focusRing}`}
        >
          {panel === "/admin" ? "Panel admin" : "Panel soporte"}
        </Link>
      )}
      <AccountLinkShell name={user.name} />
    </>
  );
}
