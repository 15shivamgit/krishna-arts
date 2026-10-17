import { PaintingCard } from "@/components/storefront/painting-card";
import type { PaintingCard as Card } from "@/services/catalog";

/**
 * "You may also like" under a painting: a swipeable row on phones (two cards and a peek of the
 * next), a 4-column grid from 640 px. CSS scroll snap only, no carousel script.
 */
export function SimilarPaintings({
  paintings,
  soldLabel,
}: {
  paintings: Card[];
  soldLabel: string;
}) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
      {paintings.map((painting) => (
        <li key={painting.id} className="w-[44%] shrink-0 snap-start sm:w-auto">
          <PaintingCard painting={painting} soldLabel={soldLabel} />
        </li>
      ))}
    </ul>
  );
}
