import { Suspense } from "react";
import { ProfileForm } from "@/components/account/profile-form";
import { PageHeader } from "@/components/panel/panel-layout";
import { cardClass } from "@/components/ui/styles";
import { SubmitButton } from "@/components/forms/fields";
import { cn } from "@/lib/cn";
import { getProfile } from "@/server/account";
import Loading from "./loading";
import { resendMyVerificationAction, updateProfileAction } from "./actions";

async function Profile({ searchParams }: { searchParams: PageProps<"/cuenta">["searchParams"] }) {
  const [profile, params] = await Promise.all([getProfile(), searchParams]);
  return (
    <>
      <PageHeader title={`Hola, ${profile.name.split(" ")[0]}`} description="Aquí gestionas tus datos, pedidos y consultas." />
      {params.bienvenida && (
        <p role="status" className="mb-4 rounded-md bg-green-50 p-4 text-sm text-green-900">
          ¡Tu correo está confirmado! Ya puedes comprar.
        </p>
      )}
      {!profile.emailVerified && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            {params.verificacion
              ? "Te enviamos un enlace nuevo. Revisa tu correo (y la carpeta de spam)."
              : "Confirma tu correo para poder comprar. Revisa el enlace que te enviamos."}
          </p>
          {!params.verificacion && (
            <form action={resendMyVerificationAction}>
              <SubmitButton variant="secondary" pendingText="Enviando…">
                Reenviar enlace
              </SubmitButton>
            </form>
          )}
        </div>
      )}
      <section aria-labelledby="mis-datos" className={cn(cardClass, "p-5")}>
        <h2 id="mis-datos" className="mb-4 text-lg font-semibold">
          Mis datos
        </h2>
        <ProfileForm action={updateProfileAction} initial={profile} />
      </section>
    </>
  );
}

export default function AccountPage(props: PageProps<"/cuenta">) {
  return (
    <Suspense fallback={<Loading />}>
      <Profile searchParams={props.searchParams} />
    </Suspense>
  );
}
