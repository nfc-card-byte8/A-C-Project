import Link from "next/link";
import { toggleWishlistAction } from "@/app/productos/[slug]/actions";
import { cn } from "@/lib/cn";
import { getCurrentUser } from "@/server/auth";
import { isInWishlist } from "@/server/wishlist";
import { HeartIcon } from "../ui/icons";
import { focusRing } from "../ui/styles";

const base = `inline-flex min-h-11 items-center gap-2 rounded-sm px-1 text-sm font-medium hover:text-brand ${focusRing}`;

export function WishlistButtonShell() {
  return (
    <span className={cn(base, "text-ink-soft")}>
      <HeartIcon /> Guardar en mi lista
    </span>
  );
}

/** Guardar o quitar de la lista de deseos. Sin sesión, lleva a entrar y vuelve a la ficha. */
export async function WishlistButton({ slug }: { slug: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href={`/entrar?volver=${encodeURIComponent(`/productos/${slug}`)}`} className={base}>
        <HeartIcon /> Guardar en mi lista
      </Link>
    );
  }
  const saved = await isInWishlist(slug);
  return (
    <form action={toggleWishlistAction}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="save" value={saved ? "0" : "1"} />
      <button type="submit" aria-pressed={saved} className={cn(base, saved && "text-brand")}>
        <HeartIcon fill={saved ? "currentColor" : "none"} />
        {saved ? "Guardado en tu lista" : "Guardar en mi lista"}
      </button>
    </form>
  );
}
