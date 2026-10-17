/** next/image only optimizes our own files and Cloudinary; other pasted hosts use a plain <img>. */
export function isOptimizableImage(src: string): boolean {
  return src.startsWith("/") || src.startsWith("https://res.cloudinary.com/");
}
