import Image from "next/image";
import { isOptimizableImage } from "@/lib/image-src";

/** The logo from Admin > Settings. Decorative: the shop name is always written beside it. */
export function BrandLogo({
  src,
  width,
  height,
  className,
  priority,
}: {
  src: string;
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
}) {
  if (isOptimizableImage(src)) {
    return (
      <Image
        src={src}
        alt=""
        width={width}
        height={height}
        priority={priority}
        className={className}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- an owner-pasted logo on another host
  return <img src={src} alt="" width={width} height={height} className={className} />;
}
