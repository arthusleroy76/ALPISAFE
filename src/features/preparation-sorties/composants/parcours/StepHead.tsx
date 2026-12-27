import { PREP_STEPS, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { HeadMeta, RelirePhrase } from "./HeadMeta";
import { StatusBanner } from "./StatusBanner";

/** Titre et phrase, rendus par le serveur : ils sont là avant que la préparation soit lue. */
export function StepHead({ step }: { step: PrepStepId }) {
  const { title, phrase } = PREP_STEPS.find((item) => item.id === step)!;
  return (
    <header className="prep-head">
      <h1 tabIndex={-1}>{title}</h1>
      <div className="prep-head-line">
        {step === "relire" ? <RelirePhrase phrase={phrase} /> : <p>{phrase}</p>}
        <HeadMeta step={step} />
      </div>
      <StatusBanner />
      <noscript><p className="notice notice-warn">{fr.prepare.noScript}</p></noscript>
    </header>
  );
}
