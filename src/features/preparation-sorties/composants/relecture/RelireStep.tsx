"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkStep, uncheckStep } from "@/features/preparation-sorties/logique/parcours/draft";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { LazyGiveOuting } from "@/features/carnet/composants/LazyGiveOuting";
import { ShareProgramme } from "@/features/programme/composants/ShareProgramme";
import { Gate } from "@/features/preparation-sorties/composants/parcours/Gate";
import { useParcours, useStepVisit } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { reviewOf, ReviewSheet } from "./ReviewSheet";
import { DecisionBlock } from "./DecisionBlock";
import { LazyRescueForm } from "@/features/preparation-sorties/composants/secours/LazyRescueForm";
import { RouteRatings } from "@/features/preparation-sorties/composants/parcours/RouteRatings";
import { RouteSourceBlock } from "@/features/preparation-sorties/composants/parcours/RouteSourceBlock";

const t = fr.prepare.review;
/** Sans réseau, le morceau peut manquer : la relecture reste entière sans ce rappel. */
const Recalled = dynamic(() => import("@/features/carnet/composants/Recalled").catch(() => ({ default: () => null })), { loading: () => null });

function Remove() {
  const { remove } = useParcours();
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "failed">("idle");
  const confirm = async () => {
    if (await remove()) router.push(prepHref("lieu"));
    else setStep("failed");
  };
  return (
    <div className="prep-remove">
      {step === "idle" ? (
        <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setStep("confirm")}>{t.remove}</button>
      ) : (
        <>
          <p role="alert">{step === "failed" ? t.removeFailed : t.confirm}</p>
          <div className="row">
            <button type="button" className="button button-primary" data-tone="danger" onClick={() => void confirm()}>{t.confirmYes}</button>
            <button type="button" className="button" data-tone="valide" onClick={() => setStep("idle")}>{t.confirmNo}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Body() {
  useStepVisit("relire");
  const { outing, id, update, now } = useParcours();
  const review = outing && reviewOf(outing, new Date(now));
  if (!outing || !review) {
    return (
      <div className="stack">
        <p>{t.empty}</p>
        <p><Link className="button" data-tone="valide" href={prepHref("lieu", id)}>{fr.prepare.choosePlace}</Link></p>
      </div>
    );
  }
  return (
    <>
      {outing.status !== "faite" && <Recalled outing={outing} />}
      <ReviewSheet
        outing={outing}
        review={review}
        edit={{
          id,
          rename: (title) => update((current) => ({ ...current, title })),
          check: (step, done) => update((current) => (done ? checkStep(current, step, Date.now()) : uncheckStep(current, step))),
          rescueForm: <LazyRescueForm />,
          // Une sortie faite ou annulée garde l'affichage habituel.
          decision: outing.status !== "faite" && outing.status !== "annulee" && <DecisionBlock />,
        }}
      />
      <RouteRatings outing={outing} credit />
      <RouteSourceBlock outing={outing} />
      <div className="prep-print"><LazyGiveOuting outing={outing} /></div>
      {/* Faite : plus de programme à donner, et « Voir mes préparations » est l'action de la barre. */}
      {outing.status !== "faite" && (
        <>
          <ShareProgramme key={outing.id} outing={outing} />
          <p className="prep-links"><Link className="link-action" href="/fr/sorties" prefetch={false}>{placeTexts.allOutings}</Link></p>
        </>
      )}
      <Remove />
    </>
  );
}

export default function RelireStep() {
  return <Gate><Body /></Gate>;
}
