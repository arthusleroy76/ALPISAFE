"use client";

/** La recherche d'un lieu par son nom dans le catalogue : `points.json` n'est lu que si elle s'affiche. */
import { fullDay } from "@/features/refuges/logique/catalogue/around";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { StructureSearch } from "@/features/refuges/composants/StructureSearch";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { nightTexts } from "@/shared/i18n/fr-nuit-refuge";
import { catalogueTexts, refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { usePoints } from "./useCatalogue";

const t = nightTexts;

export const nameOf = (point: Pick<Point, "name" | "category">) => point.name ?? refugeLabels.unnamed(point.category);
const whereOf = (point: Point) =>
  [refugeLabels.categories[point.category], refugeLabels.altitude(point.altitude), point.massif ?? catalogueTexts.countries(point.countries)].join(" · ");

export function Unread({ retry }: { retry: () => void }) {
  return (
    <>
      <p role="alert" className="notice notice-warn">{organisationTexts.around.failed}</p>
      <button type="button" className="button button-petit" data-tone="moyen" onClick={retry}>{organisationTexts.around.retry}</button>
    </>
  );
}

export function CatalogueSearch({ label, action, picked, fieldClass, onPick }: {
  label: string;
  /** Reçoit le nom et ce qui départage les homonymes. */
  action: (full: string) => string;
  picked: (full: string) => string;
  fieldClass: string;
  onPick: (point: Point) => void;
}) {
  const { data, retry } = usePoints();
  const points = data.status === "ok" ? data.points : [];
  const find = (id: string) => points.find((point) => point.id === id)!;
  if (data.status === "failed") return <Unread retry={retry} />;
  return (
    <>
      {data.status === "loading" && <p role="status" className="hint">{t.loading}</p>}
      <StructureSearch
        catalogue={{ ready: data.status === "ok", points, name: (id) => nameOf(find(id)), where: (id) => whereOf(find(id)), full: (id) => `${nameOf(find(id))}, ${whereOf(find(id))}` }}
        label={label} action={action} onPick={(id) => onPick(find(id))}
        footer={data.status === "ok" && <p className="hint">{refugeLabels.credit(data.dataDate && fullDay(data.dataDate))}</p>}
        texts={{ none: t.none, found: t.found, more: t.more, picked }} fieldClass={fieldClass}
      />
    </>
  );
}
