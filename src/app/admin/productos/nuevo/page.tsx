import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/product-form";
import { PageHeader } from "@/components/panel/panel-layout";
import { listCategoriesForAdmin } from "@/server/admin/products";
import Loading from "../../loading";
import { saveProductAction, uploadImageAction } from "../../actions";

export const metadata: Metadata = { title: "Nuevo producto" };

async function Form() {
  const categories = await listCategoriesForAdmin();
  return <ProductForm action={saveProductAction} upload={uploadImageAction} categories={categories} />;
}

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="Nuevo producto" description="Se guarda como borrador hasta que elijas «Publicado»." />
      <Suspense fallback={<Loading />}>
        <Form />
      </Suspense>
    </>
  );
}
