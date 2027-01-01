import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { toggleWishlistAction } from "@/app/productos/[slug]/actions";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { ProductCard } from "@/components/product-grid";
import { buttonClass, focusRing } from "@/components/ui/styles";
import { listWishlist } from "@/server/wishlist";
import Loading from "../loading";

export const metadata: Metadata = { title: "Mi lista de deseos" };

async function Wishlist() {
  const items = await listWishlist();
  if (items.length === 0) {
    return (
      <EmptyState title="Tu lista está vacía.">
        <p className="text-sm text-ink-soft">Pulsa “Guardar en mi lista” en cualquier producto para tenerlo a mano.</p>
        <Link href="/productos" className={buttonClass("primary", "mt-3")}>
          Ver productos
        </Link>
      </EmptyState>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5">
      {items.map((p) => (
        <li key={p.slug} className="flex flex-col">
          <ProductCard product={p} />
          <form action={toggleWishlistAction} className="mt-2">
            <input type="hidden" name="slug" value={p.slug} />
            <input type="hidden" name="save" value="0" />
            <button type="submit" className={`min-h-11 text-sm text-ink-soft underline-offset-4 hover:text-brand hover:underline ${focusRing}`}>
              Quitar<span className="sr-only"> {p.name} de la lista</span>
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default function WishlistPage() {
  return (
    <>
      <PageHeader title="Mi lista de deseos" description="Los precios y la disponibilidad se actualizan solos." />
      <Suspense fallback={<Loading />}>
        <Wishlist />
      </Suspense>
    </>
  );
}
