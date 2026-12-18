import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, FilterTabs, ListSearch, Pager, param, Td, withParams } from "@/components/panel/data";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/styles";
import { formatPrice } from "@/lib/money";
import { listProducts } from "@/server/admin/products";
import Loading from "../loading";

export const metadata: Metadata = { title: "Productos" };

const STATUS = {
  active: { label: "Publicado", tone: "success" as const },
  draft: { label: "Borrador", tone: "neutral" as const },
  archived: { label: "Archivado", tone: "warning" as const },
};

async function Products({ searchParams }: { searchParams: PageProps<"/admin/productos">["searchParams"] }) {
  const sp = await searchParams;
  const q = param(sp.q);
  const estado = param(sp.estado) as keyof typeof STATUS | undefined;
  const poco = param(sp.poco) === "1";
  const page = Number(param(sp.pagina) ?? 1) || 1;
  const data = await listProducts({ q, status: estado && estado in STATUS ? estado : undefined, lowStock: poco, page });
  const base = { q, estado, poco: poco ? "1" : undefined };

  return (
    <>
      <ListSearch action="/admin/productos" placeholder="Nombre, marca o SKU" defaultValue={q} hidden={{ estado }} />
      <FilterTabs
        tabs={[
          { href: withParams("/admin/productos", { q }), label: "Todos", active: !estado && !poco },
          ...Object.entries(STATUS).map(([k, v]) => ({ href: withParams("/admin/productos", { q, estado: k }), label: v.label, active: estado === k })),
          { href: withParams("/admin/productos", { q, poco: "1" }), label: "Poco stock", active: poco },
        ]}
      />
      {data.items.length === 0 ? (
        <EmptyState title="No hay productos con esos filtros." />
      ) : (
        <DataTable caption="Productos" head={["Producto", "Estado", "Precio", "Stock", "Categoría"]}>
          {data.items.map((p) => (
            <tr key={p.id} className="hover:bg-stone-50">
              <Td>
                <div className="flex items-center gap-3">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-white">
                    {p.image && <Image src={p.image.url} alt="" fill sizes="48px" className="object-contain p-0.5" />}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/productos/${p.id}`} className="font-medium hover:text-brand hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-xs text-stone-500">
                      {p.brand}
                      {p.variants.length > 1 && ` · ${p.variants.length} variantes`}
                      {p.featured && " · ★ Destacado"}
                    </p>
                  </div>
                </div>
              </Td>
              <Td>
                <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
              </Td>
              <Td className="tabular-nums">{formatPrice(p.priceFromCents)}</Td>
              <Td className={p.lowStock ? "font-medium text-amber-800" : "tabular-nums"}>
                {p.stock === 0 ? <span className="text-red-700">Agotado</span> : `${p.stock} ud`}
              </Td>
              <Td className="text-stone-600">{p.category?.name ?? "—"}</Td>
            </tr>
          ))}
        </DataTable>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} hrefFor={(n) => withParams("/admin/productos", { ...base, pagina: n })} />
    </>
  );
}

export default function AdminProductsPage(props: PageProps<"/admin/productos">) {
  return (
    <>
      <PageHeader
        title="Productos"
        actions={
          <Link href="/admin/productos/nuevo" className={buttonClass("primary")}>
            Nuevo producto
          </Link>
        }
      />
      <Suspense fallback={<Loading />}>
        <Products searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
