import Image from "next/image";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-md border border-line bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <Image src="/logo.png" alt="" width={56} height={56} className="mx-auto" />
          <h1 className="mt-3 font-display text-2xl font-medium">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
