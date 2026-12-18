import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddressForm } from "@/components/account/address-form";
import { SubmitButton } from "@/components/forms/fields";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { listAddresses } from "@/server/account";
import Loading from "../loading";
import { deleteAddressAction, saveAddressAction, setDefaultAddressAction } from "../actions";

export const metadata: Metadata = { title: "Direcciones" };

async function Addresses({ searchParams }: { searchParams: PageProps<"/cuenta/direcciones">["searchParams"] }) {
  const [list, params] = await Promise.all([listAddresses(), searchParams]);
  const editing = typeof params.editar === "string" ? list.find((a) => a.id === params.editar) : undefined;
  const adding = params.nueva === "1" || list.length === 0;

  if (editing || adding) {
    return (
      <section className={cn(cardClass, "p-5")} aria-labelledby="form-dir">
        <h2 id="form-dir" className="mb-4 text-lg font-semibold">
          {editing ? "Editar dirección" : "Nueva dirección"}
        </h2>
        <AddressForm action={saveAddressAction} initial={editing} />
        {list.length > 0 && (
          <Link href="/cuenta/direcciones" className="mt-4 inline-block text-sm text-stone-600 hover:underline">
            Cancelar
          </Link>
        )}
      </section>
    );
  }

  return (
    <>
      {params.guardada && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">
          Dirección guardada.
        </p>
      )}
      {list.length === 0 ? (
        <EmptyState title="Aún no tienes direcciones guardadas." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className={cn(cardClass, "flex flex-col p-5 text-sm")}>
              <div className="mb-2 flex items-center gap-2">
                <p className="font-semibold">{a.label}</p>
                {a.isDefault && <Badge tone="brand">Principal</Badge>}
              </div>
              <address className="flex-1 not-italic leading-relaxed text-stone-700">
                {a.recipientName} · {a.phone}
                <br />
                {a.line1}
                {a.line2 && `, ${a.line2}`}
                <br />
                {[a.parish, a.city, a.province].filter(Boolean).join(", ")}
                {a.reference && (
                  <>
                    <br />
                    Ref.: {a.reference}
                  </>
                )}
              </address>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/cuenta/direcciones?editar=${a.id}`} className={buttonClass("secondary")}>
                  Editar<span className="sr-only"> {a.label}</span>
                </Link>
                {!a.isDefault && (
                  <form action={setDefaultAddressAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton variant="secondary" pendingText="…">
                      Hacer principal
                    </SubmitButton>
                  </form>
                )}
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className={buttonClass("ghost", "text-red-700")}>
                    Eliminar<span className="sr-only"> {a.label}</span>
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function AddressesPage(props: PageProps<"/cuenta/direcciones">) {
  return (
    <>
      <PageHeader
        title="Direcciones de entrega"
        actions={
          <Link href="/cuenta/direcciones?nueva=1" className={buttonClass("primary")}>
            Añadir dirección
          </Link>
        }
      />
      <Suspense fallback={<Loading />}>
        <Addresses searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
