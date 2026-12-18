import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/ecuador";
import { getMyReview, getProductReviews } from "@/server/reviews";
import { buttonClass } from "../ui/styles";
import { ReviewForm } from "./review-form";
import { Stars } from "./stars";

/** Opiniones de clientes en la ficha de producto: resumen, lista y formulario. */
export async function ProductReviews({ slug }: { slug: string }) {
  const { average, total, distribution, reviews } = await getProductReviews(slug);

  return (
    <section aria-labelledby="opiniones" className="mt-16 border-t border-line pt-10">
      <h2 id="opiniones" className="font-display text-2xl font-medium sm:text-[32px]">
        Opiniones de clientes
      </h2>
      <div className="mt-6 grid gap-10 lg:grid-cols-[280px_1fr]">
        <div>
          {total > 0 ? (
            <>
              <p className="flex items-baseline gap-3">
                <span className="font-display text-5xl">{average.toFixed(1).replace(".", ",")}</span>
                <Stars value={average} size={20} />
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {total} {total === 1 ? "opinión" : "opiniones"}
              </p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {[5, 4, 3, 2, 1].map((n) => (
                  <li key={n} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 whitespace-nowrap text-ink-soft">{n} {n === 1 ? "estrella" : "estrellas"}</span>
                    <span className="h-2 flex-1 bg-mist">
                      <span className="block h-full bg-brand" style={{ width: `${(distribution[n - 1] / total) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right tabular-nums text-ink-soft">{distribution[n - 1]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-ink-soft">Todavía nadie ha opinado sobre este producto. Sé la primera persona.</p>
          )}
          <div className="mt-8">
            <Suspense fallback={null}>
              <MyReview slug={slug} />
            </Suspense>
          </div>
        </div>
        {reviews.length > 0 && (
          <ul className="divide-y divide-line">
            {reviews.map((r) => (
              <li key={r.id} className="py-6 first:pt-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars value={r.rating} />
                  {r.title && <h3 className="font-semibold">{r.title}</h3>}
                </div>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-soft">{r.body}</p>
                <p className="mt-3 text-sm text-ink-soft">
                  {r.author}, {formatDate(r.createdAt)}
                  {r.verified && <span className="ml-2 font-medium text-brand">Compra verificada</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

async function MyReview({ slug }: { slug: string }) {
  const mine = await getMyReview(slug);
  if (!mine.signedIn) {
    return (
      <div>
        <p className="mb-3 text-sm text-ink-soft">Entra en tu cuenta para dejar tu opinión.</p>
        <Link href={`/entrar?volver=${encodeURIComponent(`/productos/${slug}#opiniones`)}`} className={buttonClass("secondary")}>
          Escribir una opinión
        </Link>
      </div>
    );
  }
  if (mine.review) {
    const text =
      mine.review.status === "pending"
        ? "Gracias por tu opinión. La publicaremos en cuanto la revisemos."
        : mine.review.status === "approved"
          ? "Gracias, tu opinión ya está publicada."
          : "Tu opinión no se publicó porque no cumple las normas de la tienda.";
    return <p className="border-l-2 border-brand pl-3 text-sm">{text}</p>;
  }
  return (
    <div>
      <h3 className="mb-3 font-display text-xl">Escribe tu opinión</h3>
      <ReviewForm slug={slug} />
    </div>
  );
}
