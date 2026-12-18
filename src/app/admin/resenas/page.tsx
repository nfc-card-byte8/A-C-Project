import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { moderateReviewAction } from "@/app/admin/actions";
import { FilterTabs, param } from "@/components/panel/data";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Stars } from "@/components/reviews/stars";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { formatDateTime } from "@/lib/ecuador";
import { listReviewsForModeration } from "@/server/reviews";
import Loading from "../loading";

export const metadata: Metadata = { title: "Reseñas" };

const TABS = [
  { key: "pending", label: "Por revisar" },
  { key: "approved", label: "Publicadas" },
  { key: "rejected", label: "Rechazadas" },
] as const;

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/resenas">["searchParams"] }) {
  const sp = await searchParams;
  const estado = TABS.find((t) => t.key === param(sp.estado))?.key ?? "pending";
  const reviews = await listReviewsForModeration(estado);

  return (
    <>
      <FilterTabs
        tabs={TABS.map((t) => ({ href: t.key === "pending" ? "/admin/resenas" : `/admin/resenas?estado=${t.key}`, label: t.label, active: t.key === estado }))}
      />
      {reviews.length === 0 ? (
        <EmptyState title={estado === "pending" ? "No hay reseñas por revisar." : "No hay reseñas en esta lista."} />
      ) : (
        <ul className="space-y-4">
          {reviews.map((r) => (
            <li key={r.id} className={`${cardClass} p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/productos/${r.productSlug}`} className="font-semibold hover:text-brand hover:underline">
                    {r.productName}
                  </Link>
                  <p className="text-sm text-ink-soft">
                    {r.userName} ({r.userEmail}), {formatDateTime(r.createdAt)}
                    {r.verified && <span className="ml-2 font-medium text-brand">Compra verificada</span>}
                  </p>
                </div>
                <Stars value={r.rating} />
              </div>
              {r.title && <p className="mt-3 font-semibold">{r.title}</p>}
              <p className="mt-1 whitespace-pre-line text-ink-soft">{r.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {r.status !== "approved" && (
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button className={buttonClass("primary")}>Publicar</button>
                  </form>
                )}
                {r.status !== "rejected" && (
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="rejected" />
                    <button className={buttonClass("secondary")}>{r.status === "approved" ? "Retirar" : "Rechazar"}</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ReviewsPage(props: PageProps<"/admin/resenas">) {
  return (
    <>
      <PageHeader title="Reseñas" description="Las opiniones de clientes se publican en la tienda cuando las apruebas." />
      <Suspense fallback={<Loading />}>
        <Reviews searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
