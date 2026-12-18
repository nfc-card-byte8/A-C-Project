"use client";

import { buttonClass } from "@/components/ui/styles";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Algo salió mal</h1>
      <p className="mt-2 text-stone-600">Inténtalo de nuevo en unos segundos. Si el problema sigue, escríbenos desde Ayuda.</p>
      <button type="button" onClick={reset} className={buttonClass("primary", "mt-6")}>
        Reintentar
      </button>
    </div>
  );
}
