import type { Metadata } from "next";
import Link from "next/link";
import { missionMail } from "@/features/essai/logique/retour";
import { CONTACT } from "@/shared/contact";
import { frEssai as t } from "@/shared/i18n/fr-essai";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";

/** Page donnée par l'invitation : aucun lien du site n'y mène, et aucun moteur de recherche ne la garde. */
export const metadata: Metadata = { title: { absolute: t.title }, description: t.description, robots: { index: false, follow: false } };

export default function TrialPage() {
  return (
    <>
      <TextPage title={t.title} summary={Object.entries(t.summary).map(([id, label]) => ({ id, label }))}>
        <section aria-labelledby="avant">
          <h2 id="avant">{t.summary.avant}</h2>
          <ul>{t.before.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="notice notice-warn">{t.warning}</p>
        </section>
        <section className="missions" aria-labelledby="missions">
          <h2 id="missions">{t.summary.missions}</h2>
          {t.missions.map((mission) => (
            <div key={mission.key}>
              <h3>{mission.title}</h3>
              <p>{mission.goal}</p>
              <p><strong>{t.noteLabel}</strong> {mission.note}</p>
              <p className="row">
                <Link className="button" href={mission.from.href} prefetch={false} aria-label={t.startName(mission.from.label, mission.title)}>{mission.from.label}</Link>
                <a className="button button-quiet" data-tone="valide" href={missionMail(mission)} aria-label={t.reportName(mission.title)}>{t.report}</a>
              </p>
            </div>
          ))}
        </section>
        <section aria-labelledby="retour">
          <h2 id="retour">{t.summary.retour}</h2>
          <p>{t.questionsIntro}</p>
          <ul>{t.questions.map((question) => <li key={question}>{question}</li>)}</ul>
          {t.send.map((line) => <p key={line}>{line}</p>)}
          <p>{t.address} {CONTACT}.</p>
        </section>
      </TextPage>
      <SiteFooter prefetch={false} />
    </>
  );
}
