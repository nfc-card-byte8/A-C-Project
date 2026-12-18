import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { PageHeader } from "@/components/panel/panel-layout";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { requireUser } from "@/server/auth";
import { signOutAction } from "../../(auth)/actions";
import { SubmitButton } from "@/components/forms/fields";
import { changePasswordAction } from "../actions";

export const metadata: Metadata = { title: "Contraseña y sesión" };

async function Content() {
  await requireUser("/cuenta/seguridad");
  return (
    <div className="space-y-6">
      <section aria-labelledby="pw" className={cn(cardClass, "max-w-lg p-5")}>
        <h2 id="pw" className="mb-4 text-lg font-semibold">
          Cambiar contraseña
        </h2>
        <ChangePasswordForm action={changePasswordAction} />
      </section>
      <section aria-labelledby="sesion" className={cn(cardClass, "max-w-lg p-5")}>
        <h2 id="sesion" className="mb-2 text-lg font-semibold">
          Cerrar sesión
        </h2>
        <p className="mb-4 text-sm text-stone-600">Sal de tu cuenta en este dispositivo.</p>
        <form action={signOutAction}>
          <SubmitButton variant="secondary" pendingText="Saliendo…">
            Cerrar sesión
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}

export default function SecurityPage() {
  return (
    <>
      <PageHeader title="Contraseña y sesión" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-stone-200" />}>
        <Content />
      </Suspense>
    </>
  );
}
