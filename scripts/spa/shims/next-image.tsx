import { PUBLIC_ASSETS } from "./assets";
type Img = { src: string | { src: string }; alt?: string; width?: number; height?: number; fill?: boolean; priority?: boolean; quality?: number; unoptimized?: boolean; placeholder?: string; blurDataURL?: string; sizes?: string; className?: string; style?: React.CSSProperties; loader?: unknown };
export default function Image({ src, fill, priority, quality, unoptimized, placeholder, blurDataURL, loader, style, ...rest }: Img) {
  void priority; void quality; void unoptimized; void placeholder; void blurDataURL; void loader;
  const s = typeof src === "string" ? src : src.src;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={PUBLIC_ASSETS[s] ?? s} style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style } : style} {...rest} alt={rest.alt ?? ""} />;
}
