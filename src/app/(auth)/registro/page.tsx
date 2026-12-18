import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/auth-forms";
import { signUpAction } from "../actions";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthCard
      title="Crea tu cuenta"
      subtitle={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link href="/entrar" className="font-medium text-brand hover:underline">
            Entra aquí
          </Link>
        </>
      }
    >
      <SignUpForm action={signUpAction} />
    </AuthCard>
  );
}
