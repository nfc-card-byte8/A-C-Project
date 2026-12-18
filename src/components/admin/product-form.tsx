"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { cn } from "@/lib/cn";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "../forms/fields";
import { TrashIcon } from "../ui/icons";
import { buttonClass, cardClass, inputClass, labelClass } from "../ui/styles";

export type VariantInput = {
  id?: string;
  name: string;
  sku: string;
  /** Precios en dólares como texto, tal cual los escribe el administrador ("19,99"). */
  price: string;
  compareAtPrice: string;
  cost: string;
  stock: string;
};

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  brand: string;
  categoryId: string;
  status: "draft" | "active" | "archived";
  description: string;
  attributes: Record<string, string>;
  images: { url: string; alt: string }[];
  variants: VariantInput[];
};

const EMPTY_VARIANT: VariantInput = { name: "Estándar", sku: "", price: "", compareAtPrice: "", cost: "", stock: "0" };

const ATTRIBUTE_FIELDS = [
  { key: "genero", label: "Género", placeholder: "Femenina, Masculina, Unisex" },
  { key: "concentracion", label: "Concentración", placeholder: "Eau de Parfum" },
  { key: "formato", label: "Formato", placeholder: "100 ml" },
];

function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Alta y edición de productos. Las variantes (tallas, colores, tamaños) se editan en línea
 * y se envían como JSON en el campo oculto "variants"; el servidor las valida con Zod.
 */
export function ProductForm({
  action,
  initial,
  categories,
}: {
  action: FormAction;
  initial?: ProductFormValues;
  categories: { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState(action, null);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [variants, setVariants] = useState<VariantInput[]>(initial?.variants.length ? initial.variants : [EMPTY_VARIANT]);
  const [images, setImages] = useState(initial?.images ?? []);

  const update = (i: number, patch: Partial<VariantInput>) =>
    setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="variants" value={JSON.stringify(variants)} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <FormMessage state={state} />

      <section className={cn(cardClass, "grid gap-4 p-5 sm:grid-cols-2")}>
        <h2 className="font-semibold sm:col-span-2">Información básica</h2>
        <Field
          label="Nombre"
          name="name"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          state={{ ...state, values: undefined } as typeof state}
          className="sm:col-span-2"
        />
        <Field
          label="Dirección web (slug)"
          name="slug"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(slugify(e.target.value));
          }}
          hint={`Se verá en /productos/${slug || "…"}`}
          state={{ ...state, values: undefined } as typeof state}
        />
        <Field label="Marca" name="brand" defaultValue={initial?.brand} state={state} />
        <SelectField
          label="Categoría"
          name="categoryId"
          options={[{ value: "", label: "Sin categoría" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          defaultValue={initial?.categoryId ?? ""}
          state={state}
        />
        <SelectField
          label="Estado"
          name="status"
          options={[
            { value: "draft", label: "Borrador (no visible)" },
            { value: "active", label: "Publicado" },
            { value: "archived", label: "Archivado" },
          ]}
          defaultValue={initial?.status ?? "draft"}
          state={state}
        />
        <TextAreaField label="Descripción" name="description" rows={5} defaultValue={initial?.description} state={state} className="sm:col-span-2" />
      </section>

      <section className={cn(cardClass, "grid gap-4 p-5 sm:grid-cols-3")}>
        <h2 className="font-semibold sm:col-span-3">Atributos</h2>
        {ATTRIBUTE_FIELDS.map((a) => (
          <Field
            key={a.key}
            label={a.label}
            name={`attr_${a.key}`}
            placeholder={a.placeholder}
            defaultValue={initial?.attributes[a.key] ?? ""}
            state={state}
          />
        ))}
      </section>

      <section className={cn(cardClass, "space-y-4 p-5")}>
        <h2 className="font-semibold">Imágenes</h2>
        {images.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {images.map((img, i) => (
              <li key={img.url + i} className="relative size-24 overflow-hidden rounded-xl border border-stone-200 bg-white">
                <Image src={img.url} alt={img.alt} fill sizes="96px" className="object-contain p-1" unoptimized={!img.url.startsWith("/")} />
                <button
                  type="button"
                  onClick={() => setImages((xs) => xs.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-white/90 text-red-700 shadow"
                >
                  <TrashIcon width={14} height={14} />
                  <span className="sr-only">Quitar imagen {i + 1}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <ImageAdder onAdd={(img) => setImages((xs) => [...xs, img])} />
      </section>

      <section className={cn(cardClass, "space-y-4 p-5")}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Variantes, precio y stock</h2>
          <button type="button" onClick={() => setVariants((vs) => [...vs, { ...EMPTY_VARIANT, name: "" }])} className={buttonClass("secondary")}>
            Añadir variante
          </button>
        </div>
        <p className="text-sm text-stone-600">
          Precios en dólares con IVA incluido. El coste es interno y el cliente nunca lo ve.
        </p>
        {state?.fieldErrors?.variants && <p className="text-sm text-red-700">{state.fieldErrors.variants[0]}</p>}
        <ul className="space-y-4">
          {variants.map((v, i) => (
            <li key={v.id ?? i} className="rounded-xl border border-stone-200 p-4">
              <fieldset className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <legend className="sr-only">Variante {i + 1}</legend>
                <VariantInputField label="Nombre" value={v.name} onChange={(x) => update(i, { name: x })} placeholder="Talla M, 100 ml…" className="sm:col-span-2" />
                <VariantInputField label="SKU" value={v.sku} onChange={(x) => update(i, { sku: x })} placeholder="AC-001" />
                <VariantInputField label="Precio $" value={v.price} onChange={(x) => update(i, { price: x })} inputMode="decimal" required />
                <VariantInputField label="Antes $" value={v.compareAtPrice} onChange={(x) => update(i, { compareAtPrice: x })} inputMode="decimal" />
                <VariantInputField label="Stock" value={v.stock} onChange={(x) => update(i, { stock: x })} inputMode="numeric" />
                <VariantInputField label="Coste $" value={v.cost} onChange={(x) => update(i, { cost: x })} inputMode="decimal" />
              </fieldset>
              {variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))}
                  className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-red-700 hover:underline"
                >
                  <TrashIcon width={16} height={16} /> Quitar variante
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <SubmitButton>{initial?.id ? "Guardar cambios" : "Crear producto"}</SubmitButton>
      </div>
    </form>
  );
}

function VariantInputField({
  label,
  value,
  onChange,
  className,
  ...props
}: { label: string; value: string; onChange: (v: string) => void; className?: string } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "value"
>) {
  return (
    <label className={className}>
      <span className={labelClass}>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} {...props} />
    </label>
  );
}

function ImageAdder({ onAdd }: { onAdd: (img: { url: string; alt: string }) => void }) {
  const [url, setUrl] = useState("");
  const valid = /^(\/|https:\/\/)\S+$/.test(url);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex-1">
        <span className={labelClass}>Añadir imagen por URL</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value.trim())}
          placeholder="https://… o /products/foto.jpg"
          className={inputClass}
        />
      </label>
      <button
        type="button"
        disabled={!valid}
        onClick={() => {
          onAdd({ url, alt: "" });
          setUrl("");
        }}
        className={buttonClass("secondary")}
      >
        Añadir
      </button>
    </div>
  );
}
