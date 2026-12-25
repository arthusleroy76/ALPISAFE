import type { Metadata } from "next";
import { JsonLd } from "@/shared/seo/JsonLd";
import { LieuStep } from "@/features/preparation-sorties/composants/parcours/LieuStep";
import { StepHead } from "@/features/preparation-sorties/composants/parcours/StepHead";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/preparer",
  title: "Préparer une sortie en montagne",
  description: "Prépare ta sortie pas à pas : lieu, date, météo, puis relis ce qu’il reste à vérifier. La préparation se garde sur ton appareil, sans compte.",
});

export default function PreparePage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Préparer une sortie", path: "/fr/preparer" }])} />
      <LieuStep head={<StepHead step="lieu" />} />
    </>
  );
}
