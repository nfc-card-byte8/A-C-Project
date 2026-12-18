import Image from "next/image";

type Props = {
  image: { url: string; alt: string } | null;
  name: string;
  priority?: boolean;
  sizes?: string;
};

/**
 * Imagen de producto. Las fotos actuales del catálogo son pequeñas, por eso se muestran
 * enteras (object-contain) sobre blanco en lugar de recortarlas.
 */
export function ProductImage({ image, name, priority, sizes }: Props) {
  if (!image) {
    return (
      <div
        role="img"
        aria-label={name}
        className="flex aspect-square w-full items-center justify-center rounded-xl bg-stone-100 text-3xl font-semibold text-stone-400"
      >
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-white">
      <Image
        src={image.url}
        alt={image.alt || name}
        fill
        sizes={sizes ?? "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
        className="object-contain p-3"
        priority={priority}
      />
    </div>
  );
}
