import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/auth-forms";
import { safeReturnPath } from "@/lib/form-utils";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

async function Form({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { volver, restablecida } = await searchParams;
  const next = safeReturnPath(typeof volver === "string" ? volver : undefined);
  return (
    <>
      {restablecida && (
        <p role="status" className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">
          Contraseña actualizada. Ya puedes entrar.
        </p>
      )}
      <SignInForm action={signInAction} next={next} />
    </>
  );
}

export default function SignInPage(props: PageProps<"/entrar">) {
  return (
    <AuthCard
      title="Entrar a tu cuenta"
      subtitle={
        <>
          ¿Eres nuevo?{" "}
          <Link href="/registro" className="font-medium text-brand hover:underline">
            Crea tu cuenta
          </Link>
        </>
      }
    >
      <Suspense fallback={<SignInForm action={signInAction} />}>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </AuthCard>
  );
}
