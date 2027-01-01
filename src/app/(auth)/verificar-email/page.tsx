import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResendVerificationForm } from "@/components/auth/auth-forms";
import { resendVerificationAction } from "../actions";

export const metadata: Metadata = { title: "Confirma tu correo", robots: { index: false } };

async function Content({ searchParams }: { searchParams: PageProps<"/verificar-email">["searchParams"] }) {
  const { correo } = await searchParams;
  return <ResendVerificationForm action={resendVerificationAction} email={typeof correo === "string" ? correo : ""} />;
}

export default function VerifyEmailPage(props: PageProps<"/verificar-email">) {
  return (
    <AuthCard
      title="Confirma tu correo"
      subtitle="Para proteger tu cuenta, ábrela desde el enlace que te enviamos. Revisa también la carpeta de spam."
    >
      <Suspense>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </AuthCard>
  );
}
