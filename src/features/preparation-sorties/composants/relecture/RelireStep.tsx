"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkStep, uncheckStep } from "@/features/preparation-sorties/logique/parcours/draft";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { LazyGiveOuting } from "@/features/carnet/composants/LazyGiveOuting";
import { ShareProgramme } from "@/features/programme/composants/ShareProgramme";
import { Gate } from "@/features/preparation-sorties/composants/parcours/Gate";
import { useParcours, useStepVisit } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { reviewOf, ReviewSheet } from "./ReviewSheet";
import { RouteRatings } from "@/features/preparation-sorties/composants/parcours/RouteRatings";
import { RouteSourceBlock } from "@/features/preparation-sorties/composants/parcours/RouteSourceBlock";

const t = fr.prepare.review;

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
        <button type="button" className="button button-quiet" onClick={() => setStep("confirm")}>{t.remove}</button>
      ) : (
        <>
          <p role="alert">{step === "failed" ? t.removeFailed : t.confirm}</p>
          <div className="row">
            <button type="button" className="button" onClick={() => void confirm()}>{t.confirmYes}</button>
            <button type="button" className="button button-primary" onClick={() => setStep("idle")}>{t.confirmNo}</button>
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
        <p><Link className="button" href={prepHref("lieu", id)}>{fr.prepare.choosePlace}</Link></p>
      </div>
    );
  }
  return (
    <>
      <ReviewSheet
        outing={outing}
        review={review}
        edit={{
          id,
          rename: (title) => update((current) => ({ ...current, title })),
          check: (step, done) => update((current) => (done ? checkStep(current, step, Date.now()) : uncheckStep(current, step))),
        }}
      />
      <RouteRatings outing={outing} credit />
      <RouteSourceBlock outing={outing} />
      <div className="prep-print"><LazyGiveOuting outing={outing} /></div>
      {/* Faite : plus de programme à donner, et « Voir mes sorties » est l'action de la barre. */}
      {outing.status !== "faite" && (
        <>
          <ShareProgramme key={outing.id} outing={outing} />
          <p className="prep-links"><Link href="/fr/sorties" prefetch={false}>{t.mine}</Link></p>
        </>
      )}
      <Remove />
    </>
  );
}

export default function RelireStep() {
  return <Gate><Body /></Gate>;
}
