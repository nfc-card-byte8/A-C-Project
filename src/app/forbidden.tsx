import Link from "next/link";
import { buttonClass } from "@/components/ui/styles";

export default function Forbidden() {
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <p className="text-sm font-semibold text-brand">Acceso restringido</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">No tienes permiso para ver esta sección</h1>
      <p className="mt-2 text-stone-600">Si crees que es un error, pide acceso a un administrador.</p>
      <Link href="/" className={buttonClass("secondary", "mt-6")}>
        Volver a la tienda
      </Link>
    </div>
  );
}
