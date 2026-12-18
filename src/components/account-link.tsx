import Link from "next/link";
import { UserIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

/** Acceso a la cuenta. Cuando exista la sesión mostrará el nombre del cliente (en Suspense). */
export function AccountLink({ name }: { name?: string | null }) {
  return (
    <Link
      href="/cuenta"
      className={`flex h-11 items-center gap-2 rounded-full px-3 text-sm hover:bg-stone-100 ${focusRing}`}
    >
      <UserIcon />
      <span className="hidden max-w-32 truncate sm:inline">{name ? `Hola, ${name.split(" ")[0]}` : "Mi cuenta"}</span>
      <span className="sr-only sm:hidden">Mi cuenta</span>
    </Link>
  );
}
