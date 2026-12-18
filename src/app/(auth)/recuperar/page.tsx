import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { RequestResetForm } from "@/components/auth/auth-forms";
import { requestResetAction } from "../actions";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthCard title="Recupera tu contraseña" subtitle="Te enviaremos un enlace para crear una nueva.">
      <RequestResetForm action={requestResetAction} />
      <p className="mt-6 text-center text-sm">
        <Link href="/entrar" className="text-brand hover:underline">
          Volver a entrar
        </Link>
      </p>
    </AuthCard>
  );
}
