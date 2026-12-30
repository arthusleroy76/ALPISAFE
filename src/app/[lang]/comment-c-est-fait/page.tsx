import type { Metadata } from "next";
import Link from "next/link";
import { ASPECT_MIN_SLOPE } from "@/features/carte/relief/aspect";
import { SLOPE_CLASSES } from "@/features/carte/logique/slopes";
import { CORRECTIONS } from "@/features/comment-c-est-fait/donnees/corrections";
import { ICE_DAYS, ICE_MIN_HOURS } from "@/features/debits-et-glace/logique/ice";
import { ABOVE_STEP, MIN_GAP, MIN_SPAN } from "@/features/meteo-avalanches/meteo/logique/levels";
import { STEEP_SLOPE } from "@/features/preparation-sorties/logique/parcours/terrain";
import { DEFAULT_PACE, DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { PAUSES_NOTE, RULE_SOURCES, ruleLines, RULES_READ_ON } from "@/features/preparation-sorties/logique/sortie/schedule-rules";
import { CONTACT, mailtoHref } from "@/shared/contact";
import { frCommentCEstFait as t } from "@/shared/i18n/fr-comment-c-est-fait";
import { JsonLd } from "@/shared/seo/JsonLd";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import { SLOPE_WINDOW_M } from "@/shared/trace/gradient";
import { computeStats } from "@/shared/trace/stats";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";

const PATH = "/fr/comment-c-est-fait";

export const metadata: Metadata = pageMetadata({ path: PATH, title: t.title, description: t.description });

const c = t.calculations;
const [hikingRule, outsideRange] = ruleLines("randonnee", "randonnee", DEFAULT_TIMING.pace);
const [skiRule, skiDescent] = ruleLines("ski", "ski", DEFAULT_TIMING.pace);

const CALCULATIONS = [
  { title: c.climb.title, rules: c.climb.rules(computeStats([]).ascentThresholdM), limit: c.climb.limit },
  {
    title: c.slopes.title,
    rules: c.slopes.rules({ map: SLOPE_CLASSES[0].from, aspect: ASPECT_MIN_SLOPE, steep: STEEP_SLOPE, windowM: SLOPE_WINDOW_M }),
    limit: c.slopes.limit,
  },
  { title: c.bulletin.title, rules: c.bulletin.rules(ASPECT_MIN_SLOPE), limit: c.bulletin.limit },
  { title: c.ice.title, rules: c.ice.rules(ICE_DAYS, ICE_MIN_HOURS), limit: c.ice.limit },
  { title: c.levels.title, rules: c.levels.rules({ span: MIN_SPAN, gap: MIN_GAP, step: ABOVE_STEP }), limit: c.levels.limit },
];

const longDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

function Limit({ children }: { children: string }) {
  return <p><strong>{t.limitLabel}</strong> {children}</p>;
}

export default function HowItWorksPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: t.title, path: PATH }])} />
      <TextPage title={t.title} summary={Object.entries(t.summary).map(([id, label]) => ({ id, label }))}>
        <section aria-labelledby="qui">
          <h2 id="qui">{t.summary.qui}</h2>
          <p>{t.who.intro}</p>
          <ul>{t.who.commitments.map((line) => <li key={line}>{line}</li>)}</ul>
          <p>{t.who.limit}</p>
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/mentions-legales" prefetch={false}>{t.who.links.legal}</Link>
            <Link className="button button-quiet button-petit" href="/fr/sources" prefetch={false}>{t.who.links.sources}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite" prefetch={false}>{t.who.links.safety}</Link>
          </p>
        </section>
        <section aria-labelledby="calculs">
          <h2 id="calculs">{t.summary.calculs}</h2>
          <h3>{c.schedule.title}</h3>
          <p>{c.schedule.apart} {c.schedule.formula}</p>
          <ul>
            <li><strong>{c.schedule.hiking}</strong> {hikingRule}</li>
            <li><strong>{c.schedule.ski}</strong> {skiRule} {skiDescent}</li>
            <li>{c.schedule.other(DEFAULT_PACE.flatKmH, DEFAULT_PACE.ascentMH, DEFAULT_PACE.descentMH)}</li>
          </ul>
          <p>{c.schedule.ownPace}</p>
          <p>
            {c.schedule.read(RULES_READ_ON)}{" "}
            {RULE_SOURCES.map(({ label, url }, i) => (
              <span key={url}>{i > 0 && " · "}<a href={url} rel="noopener">{label}</a></span>
            ))}
          </p>
          <Limit>{`${outsideRange} ${PAUSES_NOTE} ${c.schedule.uncounted}`}</Limit>
          {CALCULATIONS.map(({ title, rules, limit }) => (
            <div key={title}>
              <h3>{title}</h3>
              {rules.map((rule) => <p key={rule}>{rule}</p>)}
              <Limit>{limit}</Limit>
            </div>
          ))}
        </section>
        <section aria-labelledby="reprend">
          <h2 id="reprend">{t.summary.reprend}</h2>
          {t.taken.map((line) => <p key={line}>{line}</p>)}
          <p><Link className="button button-quiet button-petit" href="/fr/sources" prefetch={false}>{t.who.links.sources}</Link></p>
        </section>
        <section aria-labelledby="jamais">
          <h2 id="jamais">{t.summary.jamais}</h2>
          {t.never.map((line) => <p key={line}>{line}</p>)}
        </section>
        <section aria-labelledby="corrections">
          <h2 id="corrections">{t.summary.corrections}</h2>
          <p>{t.corrections.intro}</p>
          <ul>
            {CORRECTIONS.map(({ day, wrong, now }) => (
              <li key={wrong}>
                <strong><time dateTime={day}>{longDay.format(new Date(day))}</time></strong>
                <br />{t.corrections.was} {wrong}
                <br />{t.corrections.now} {now}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="signaler">
          <h2 id="signaler">{t.summary.signaler}</h2>
          <p>{t.report.text}</p>
          <p>{t.report.emergency}</p>
          <p><a className="button button-quiet button-petit" href={mailtoHref(t.report.subject, t.report.body)}>{t.report.link}</a></p>
          <p>{t.report.address} {CONTACT}.</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
