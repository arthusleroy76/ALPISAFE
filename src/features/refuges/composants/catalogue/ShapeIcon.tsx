import type { Category } from "@/features/refuges/logique/catalogue/structure";

/** Les mêmes formes que sur la carte (`carte/style/structure-icons.ts`), toujours à côté du nom du type. */
const PATHS: Record<Category, string> = {
  refuge: "M2 2h12v12H2z",
  cabane: "M8 1.5L15 13.5H1z",
  abri: "M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z",
  bivouac: "M8 .5L15.5 8 8 15.5.5 8z",
  autre: "M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
};

export function ShapeIcon({ category }: { category: Category }) {
  return (
    <svg className="shape-icon" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d={PATHS[category]} fillRule="evenodd" />
    </svg>
  );
}
