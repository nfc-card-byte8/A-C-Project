import Link from "next/link";
import { getCart } from "@/server/cart";

export async function CartLink() {
  const { totals } = await getCart();
  return (
    <Link href="/carrito" className="hover:underline">
      Carrito{totals.itemCount > 0 ? ` (${totals.itemCount})` : ""}
    </Link>
  );
}
