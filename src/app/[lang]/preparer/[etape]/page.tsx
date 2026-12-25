import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StepBody } from "@/features/preparation-sorties/composants/parcours/StepBody";
import { StepHead } from "@/features/preparation-sorties/composants/parcours/StepHead";
import { PREP_STEPS, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { braConfigured } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

/** `lieu` est la première page (redirection dans `next.config.ts`) ; une autre adresse répond un vrai 404. */
export const ensureStatic = "navigation";
const PAGES = PREP_STEPS.filter((step) => step.id !== "lieu");
const stepBySlug = (slug: string) => PAGES.find((step) => step.id === slug);

export function generateStaticParams() {
  return PAGES.map((step) => ({ etape: step.id }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/preparer/[etape]">): Promise<Metadata> {
  const step = stepBySlug((await params).etape);
  // Ces pages lisent une préparation de l'appareil : rien à indexer.
  return step ? { title: `${step.label} · Préparer une sortie`, description: step.phrase, robots: { index: false, follow: false } } : {};
}

export default async function PrepareStepPage({ params }: PageProps<"/[lang]/preparer/[etape]">) {
  const step = stepBySlug((await params).etape);
  if (!step) notFound();
  return (
    <div className={`prep-page prep-${step.id}`}>
      <StepHead step={step.id} />
      <StepBody step={step.id as Exclude<PrepStepId, "lieu">} braAvailable={braConfigured} />
    </div>
  );
}
