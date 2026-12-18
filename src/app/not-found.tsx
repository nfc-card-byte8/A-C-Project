import Link from "next/link";
import { SearchForm } from "@/components/search-box";
import { buttonClass } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <p className="text-sm font-semibold text-brand">Error 404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">No encontramos esta página</h1>
      <p className="mt-2 text-stone-600">Puede que el producto ya no esté disponible. Prueba a buscarlo:</p>
      <SearchForm id="buscar-404" className="mt-6" />
      <Link href="/" className={buttonClass("secondary", "mt-6")}>
        Volver al inicio
      </Link>
    </div>
  );
}
