import Link from "next/link";
import { getCart } from "@/server/cart";
import { CartIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

export function CartLinkShell({ count }: { count?: number }) {
  const label = count ? `Carrito, ${count} ${count === 1 ? "artículo" : "artículos"}` : "Carrito";
  return (
    <Link
      href="/carrito"
      aria-label={label}
      className={`relative flex h-11 items-center gap-2 rounded-full px-3 hover:bg-stone-100 ${focusRing}`}
    >
      <CartIcon />
      <span className="hidden text-sm sm:inline">Carrito</span>
      {count ? (
        <span className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-semibold leading-5 text-white sm:static sm:ml-0.5">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}

export async function CartLink() {
  const { totals } = await getCart();
  return <CartLinkShell count={totals.itemCount} />;
}
