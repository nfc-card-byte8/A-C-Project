import Link from "next/link";
import { focusRing } from "./ui/styles";

/** Título de sección de la tienda: serif de la casa y enlace opcional a la vista completa. */
export function SectionHeading({ id, title, href, linkText }: { id: string; title: string; href?: string; linkText?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-3">
      <h2 id={id} className="font-display text-2xl font-medium sm:text-[32px] sm:leading-tight">
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className={`shrink-0 text-sm font-semibold text-brand underline-offset-4 hover:underline ${focusRing}`}
        >
          {linkText ?? "Ver todo"}
        </Link>
      )}
    </div>
  );
}
