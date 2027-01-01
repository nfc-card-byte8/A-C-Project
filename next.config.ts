import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Permite forbidden()/unauthorized() en los paneles (app/forbidden.tsx).
  experimental: { authInterrupts: true },
  partialPrefetching: true,
  // El logo del PDF se lee del disco en ejecución: hay que incluirlo en la función de Vercel.
  outputFileTracingIncludes: { "/pedido/*/nota.pdf": ["./src/server/pdf/logo.png"] },
  // Fotos de producto subidas desde el panel de admin (Vercel Blob).
  images: { remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
