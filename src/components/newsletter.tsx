import Link from "next/link";
import { newsletterAction } from "@/app/cuenta/actions";
import { getNewsletterStatus } from "@/server/account";
import { focusRing } from "./ui/styles";

const buttonCls = `inline-flex min-h-11 items-center justify-center rounded-sm bg-brand-accent px-6 text-sm font-semibold text-ink hover:bg-white ${focusRing} focus-visible:outline-white`;

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="boletin" className="border-b border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="boletin" className="font-display text-2xl font-medium sm:text-3xl">
            Ofertas y lanzamientos, primero para ti
          </h2>
          <p className="mt-2 max-w-lg text-sm text-white/70">
            Un correo cuando lleguen novedades o haya precios rebajados. Te das de baja cuando quieras.
          </p>
        </div>
        <div className="shrink-0">{children}</div>
      </div>
    </section>
  );
}

export function NewsletterShell() {
  return (
    <Frame>
      <Link href="/registro" className={buttonCls}>
        Quiero recibir ofertas
      </Link>
    </Frame>
  );
}

/**
 * Boletín: como el registro es obligatorio, la suscripción es el consentimiento de marketing
 * de la cuenta (marketingOptIn). Sin sesión lleva a crear la cuenta.
 */
export async function Newsletter() {
  const { signedIn, subscribed } = await getNewsletterStatus();
  if (!signedIn) return <NewsletterShell />;
  return (
    <Frame>
      <form action={newsletterAction} className="flex flex-wrap items-center gap-4">
        <input type="hidden" name="subscribe" value={subscribed ? "0" : "1"} />
        {subscribed ? (
          <>
            <p className="text-sm text-brand-accent" role="status">Ya recibes nuestras ofertas.</p>
            <button type="submit" className={`min-h-11 text-sm text-white/70 underline underline-offset-4 hover:text-white ${focusRing} focus-visible:outline-white`}>
              Darme de baja
            </button>
          </>
        ) : (
          <button type="submit" className={buttonCls}>
            Quiero recibir ofertas
          </button>
        )}
      </form>
    </Frame>
  );
}
