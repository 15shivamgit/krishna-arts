import { AppError } from "@/lib/errors";
import { getPrisma } from "@/lib/prisma";

// Drag-to-reorder for categories, banners, media and testimonials: the client sends every id in
// the new order and we write sortOrder 1..n in one transaction.

export type SortableModel = "category" | "banner" | "mediaItem" | "testimonial";

export async function reorderRows(model: SortableModel, ids: string[]): Promise<void> {
  if (new Set(ids).size !== ids.length) {
    throw new AppError("VALIDATION_ERROR", "The same item appears twice in the new order.");
  }
  const prisma = getPrisma();
  // A loose delegate type: all four models have `id` and `sortOrder`.
  const delegate = prisma[model] as unknown as {
    count: (args: { where: { id: { in: string[] } } }) => Promise<number>;
    update: (args: { where: { id: string }; data: { sortOrder: number } }) => unknown;
  };
  const found = await delegate.count({ where: { id: { in: ids } } });
  if (found !== ids.length) {
    throw new AppError(
      "CONFLICT",
      "The list changed while you were sorting. Reload and try again.",
    );
  }
  await prisma.$transaction(
    ids.map(
      (id, index) => delegate.update({ where: { id }, data: { sortOrder: index + 1 } }) as never,
    ),
  );
}
