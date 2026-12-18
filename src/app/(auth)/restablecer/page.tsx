import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { resetPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

async function Content({ searchParams }: { searchParams: PageProps<"/restablecer">["searchParams"] }) {
  const { token, error } = await searchParams;
  if (typeof token !== "string" || error) {
    return (
      <div className="space-y-4 text-center text-sm">
        <p>El enlace no es válido o caducó.</p>
        <Link href="/recuperar" className="font-medium text-brand hover:underline">
          Pide un enlace nuevo
        </Link>
      </div>
    );
  }
  return <ResetPasswordForm action={resetPasswordAction} token={token} />;
}

export default function ResetPage(props: PageProps<"/restablecer">) {
  return (
    <AuthCard title="Crea una contraseña nueva">
      <Suspense>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </AuthCard>
  );
}
