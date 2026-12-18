import Image from "next/image";

type Props = { image: { url: string; alt: string } | null; name: string; priority?: boolean };

/** Imagen de producto con marcador neutro mientras no haya fotos del catálogo. */
export function ProductImage({ image, name, priority }: Props) {
  if (!image) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-stone-200 text-3xl font-semibold text-stone-400">
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white">
      <Image
        src={image.url}
        alt={image.alt || name}
        fill
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
        className="object-contain p-4"
        priority={priority}
      />
    </div>
  );
}
