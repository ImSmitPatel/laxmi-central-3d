import manifest from "@/data/images.json";

export type ImageName = keyof typeof manifest;
/** Responsive image served from pre-built WebP sizes. Always keeps the original proportions available. */
export function Img({ name, alt, sizes = "100vw", eager, className, style }: { name: ImageName; alt: string; sizes?: string; eager?: boolean; className?: string; style?: React.CSSProperties }) {
  const { w, r } = manifest[name], big = w.at(-1) ?? 900, file = (n: number) => `/images/${name}-${n}.webp`;
  return (
    <img
      src={w.length ? file(w[Math.min(1, w.length - 1)]) : `/images/${name}.webp`} srcSet={w.length ? w.map((n) => `${file(n)} ${n}w`).join(", ") : undefined}
      sizes={w.length ? sizes : undefined} width={big} height={Math.round(big / r)} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding="async" className={className} style={style}
    />
  );
}
