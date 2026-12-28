/** « Relire » : ce qu'il reste à vérifier, ce que personne n'a évalué, ce qui est noté. Aucun verdict. Une sortie faite n'a plus rien à vérifier. */
import { fr } from "@/shared/i18n/fr";
import { SIGN_LABELS } from "@/shared/i18n/fr-pictos";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { BULLETIN_SERVICES, type BulletinExtract } from "./bulletin";
import { basisOf, CHECKABLE, EMPTY_PREP, placeKey, PREP_STEPS, type PrepPlace, type PrepStepId, type TerrainNote, type WeatherCopy } from "./prep";
import { checkedText, dateTitle, hutFull, isHutFull, momentText, prepStates, whenText } from "./states";
import { terrainTimeline } from "./terrain";
import { localDay, reach } from "./weather-slots";

export type ReviewAction = "Compléter" | "Revoir" | "Modifier" | null;
export type ReviewLine = { id: string; step: PrepStepId; title: string; text: string; action: ReviewAction; detail?: string };
export type Review = {
  toCheck: ReviewLine[];
  notAssessed: ReviewLine[];
  filled: ReviewLine[];
  /** Les retours de terrain, le plus récent en haut, puis les notes personnelles. */
  notes: ReviewLine[];
  /** `elsewhere` : un extrait a été lu pour un autre lieu, il n'est pas rendu. */
  bulletins: { shown: BulletinExtract[]; elsewhere: boolean };
  /** Absente quand le lieu ou la date ont changé depuis la lecture. */
  forecast: { text: string; day: string; copy: WeatherCopy } | null;
};

const SOURCES: Record<PrepPlace["source"], string> = {
  alpisafe: "massif AlpiSafe", ign: "IGN", osm: "OpenStreetMap", c2c: "camptocamp.org", "osm-way": "OpenStreetMap", ch: "La Suisse à pied", off: "sentier publié par un organisme public", gpx: "ton fichier GPX", carte: "point pris sur la carte",
};

const daysSince = (day: string, now: Date) => Math.round((Date.parse(localDay(now)) - Date.parse(day)) / 86_400_000);

/** L'âge d'une observation, écrit sans le juger. */
export function observedAge(observedOn: string, now: Date): string {
  if (!observedOn) return "Date d’observation non notée";
  const days = daysSince(observedOn, now);
  if (days === 0) return "Observé aujourd’hui";
  if (days === 1) return "Observé hier";
  return days > 0 ? `Observé il y a ${days} jours (${longDate(observedOn)})` : `Observé le ${longDate(observedOn)}`;
}

/** Sur papier, « hier » ne veut plus rien dire : la date est toujours écrite. */
function noteDetail(note: TerrainNote, now: Date): string {
  if (note.kind !== "terrain") return "";
  const age = observedAge(note.observedOn, now);
  const bare = note.observedOn && !age.includes(longDate(note.observedOn));
  return [
    bare ? `${age} (${longDate(note.observedOn)})` : age,
    note.area && `Lieu : ${note.area}`,
    note.source ? `Source : ${note.source}` : "Source non notée",
    note.signs.length > 0 && `Signes notés : ${note.signs.map((sign) => SIGN_LABELS[sign]).join(", ")}`,
  ].filter(Boolean).join(" · ");
}

export function buildReview(outing: SavedOuting, now: Date): Review {
  const prep = outing.prep ?? EMPTY_PREP;
  const review: Review = { toCheck: [], notAssessed: [], filled: [], notes: [], bulletins: { shown: [], elsewhere: false }, forecast: null };
  if (!prep.place && !outing.main) return review;

  const line = (step: PrepStepId, id: string, title: string, text: string, action: ReviewAction = null): ReviewLine => ({ id, step, title, text, action });
  const check = (...args: Parameters<typeof line>) => void review.toCheck.push(line(...args));
  const unknown = (...args: Parameters<typeof line>) => void review.notAssessed.push(line(...args));
  const note = (step: PrepStepId, id: string, title: string, text: string) => void review.filled.push(line(step, id, title, text, "Modifier"));

  const done = outing.status === "faite";
  /** Sur une sortie faite, ce qui manque se dit d'une seule ligne, sans rien demander. */
  const gaps: string[] = [];
  const missing = (gap: string, ...args: Parameters<typeof line>) => (done ? void gaps.push(gap) : check(...args));

  const states = prepStates(outing);
  const { date } = outing.details;
  const { when } = basisOf(outing);
  const range = reach(date || prep.period || "", now);
  const { read } = prep.weather;
  const terrain = prep.terrain.filter((item) => item.kind === "terrain");
  const { night } = prep;

  if (outing.status !== "preparation") {
    note("lieu", "etat", "État de la sortie", fr.prepare.status[outing.status]);
  }

  if (!done) {
    if (!when) check("lieu", "date", "Date", outing.status === "reportee" ? "Sortie reportée : aucune nouvelle date." : "Date pas encore fixée.", "Compléter");
    else if (range.status === "past") check("lieu", "date", "Date", `Date passée : ${whenText(when)}.`, "Modifier");
    else if (!date) check("lieu", "date", "Date", `Jour pas encore choisi, ${whenText(when)}.`, "Compléter");
  }

  states.lieu.reasons.forEach((reason, i) => check("lieu", `trace-${i}`, "Lieu et date", reason, "Revoir"));

  const stale = states.meteo.reasons;
  stale.forEach((reason, i) => check("meteo", i ? `meteo-${i}` : "meteo", "Météo", reason, "Revoir"));
  if (!stale.length) {
    if (!read) missing("prévision", "meteo", "meteo", "Météo", "Prévision pas lue.", "Compléter");
    else {
      if (!done) check("meteo", "meteo", "Météo", `Prévision lue ${momentText(read.askedAt)}. À relire avant de partir.`, "Revoir");
      // Sans base lisible, rien ne dit pour quel lieu la copie a été faite : elle n'est pas rendue.
      if (read.copy && prep.basis.meteo) review.forecast = { text: `Copie de la prévision lue ${momentText(read.askedAt)}.`, day: read.day, copy: read.copy };
      if (done && !review.forecast) check("meteo", "meteo", "Météo", `Prévision lue ${momentText(read.askedAt)}.`);
    }
  }

  for (const step of ["conditions", "organisation", "repli"] as const) {
    const label = PREP_STEPS.find((item) => item.id === step)!.label;
    states[step].reasons.forEach((reason, i) => check(step, `${step}-${i}`, label, reason, "Revoir"));
  }

  if (!terrain.length) missing("retour de terrain", "conditions", "terrain", "Retour de terrain", `Aucun retour de terrain noté pour ${prep.place?.name ?? "ce tracé"}.`, "Compléter");
  if (isHutFull(night)) check("organisation", "nuit", "Nuit en refuge", hutFull(night), "Modifier");
  else if (night.planned && night.booking === "a-faire") check("organisation", "nuit", "Nuit en refuge", `${night.hut.trim() || "Refuge"} : réservation ${done ? "non notée" : "à faire"}.`, "Compléter");
  else if (night.planned && night.booking === "demandee") check("organisation", "nuit", "Nuit en refuge", `${night.hut.trim() || "Refuge"} : réservation demandée, ${done ? "confirmation non notée" : "pas confirmée"}.`, "Modifier");
  if (!outing.timing.start) missing("heure de départ", "organisation", "depart", "Heure de départ", "Heure de départ non notée.", "Compléter");
  if (!prep.triggers.trim() && !outing.planB.note.trim()) missing("repli", "repli", "repli", "Repli", "Repli, report ou renoncement non noté.", "Compléter");

  unknown("conditions", "avalanche", "Danger d’avalanche", `AlpiSafe ne l’évalue pas.${done ? "" : " Lis le bulletin d’avalanche en entier."}`);
  unknown("conditions", "terrain-reel", "État réel du terrain", "AlpiSafe ne le connaît pas.");
  if (!terrain.length) unknown("conditions", "sans-retour", "Retour de terrain", "L’absence de retour ne dit rien de l’état du terrain.");
  if (!outing.main) unknown("lieu", "sans-trace", "Pentes et horaire", "Sans tracé, ni pentes ni horaire.");
  if (range.status === "beyond" && !done) unknown("meteo", "portee", "Prévision", `La prévision porte sur 7 jours : reviens à partir du ${longDate(range.readableFrom!)}.`);
  if (range.status === "past") unknown("meteo", "portee", "Prévision", "Date passée : plus de prévision à lire.");

  if (prep.place) note("lieu", "lieu", "Lieu", `${[prep.place.name, prep.place.where].filter(Boolean).join(", ")} · Source : ${SOURCES[prep.place.source]}`);
  if (when) note("lieu", "date", "Date", dateTitle(when));
  // Le jour fait se corrige dans « Mes sorties » : aucun lien vers l'étape Lieu.
  else if (done && outing.done) review.filled.push(line("lieu", "date", "Date", dateTitle(outing.done.on)));
  if (prep.weather.note.trim()) note("meteo", "surveiller", "Ce que je surveille", prep.weather.note);
  for (const item of [...terrainTimeline(prep.terrain), ...prep.terrain.filter((entry) => entry.kind === "perso")]) {
    const title = item.kind === "terrain" ? "Retour de terrain" : "Note personnelle";
    review.notes.push({ ...line("conditions", `note-${item.id}`, title, item.text, "Modifier"), detail: noteDetail(item, now) });
  }
  const bulletins = BULLETIN_SERVICES.flatMap((service) => prep.bulletins[service] ?? []);
  review.bulletins.shown = bulletins.filter((bulletin) => bulletin.place === placeKey(prep.place));
  review.bulletins.elsewhere = review.bulletins.shown.length < bulletins.length;
  const latest = terrain.map((item) => item.observedOn).filter(Boolean).sort().at(-1);
  if (latest) {
    const age = observedAge(latest, now);
    note("conditions", "dernier-retour", "Âge des retours", `Retour le plus récent : ${age[0].toLocaleLowerCase("fr-FR")}${age.slice(1)}.`);
  }
  if (outing.details.participants.length) note("organisation", "groupe", "Groupe", outing.details.participants.join(", "));
  if (prep.access.trim()) note("organisation", "acces", "Accès", prep.access);
  if (night.planned === false) note("organisation", "nuit", "Nuit en refuge", "Pas de nuit en refuge.");
  if (night.planned && night.booking === "confirmee") {
    note("organisation", "nuit", "Nuit en refuge", `${night.hut.trim() || "Refuge"} : réservation confirmée${night.bookedFor ? `, notée pour le ${longDate(night.bookedFor)}` : ""}.`);
  }
  if (outing.timing.start) note("organisation", "depart", "Heure de départ", outing.timing.start.replace(":", " h "));
  if (prep.triggers.trim()) note("repli", "triggers", "Ce qui ferait changer le plan", prep.triggers);
  if (outing.planB.note.trim()) note("repli", "plan-b", "Repli, report ou renoncement", outing.planB.note);
  if (outing.planB.limit) note("repli", "limite", "Heure limite", outing.planB.limit.replace(":", " h "));
  for (const step of CHECKABLE) {
    if (states[step].state !== "verifiee") continue;
    review.filled.push(line(step, `coche-${step}`, PREP_STEPS.find((item) => item.id === step)!.label, checkedText(prep.checked[step]!), done ? null : "Modifier"));
  }
  if (done) {
    review.filled.push(...review.toCheck.splice(0).map((item) => ({ ...item, action: null })));
    const list = gaps.join(", ");
    if (list) review.filled.push(line("relire", "non-note", "Non noté", `${list[0].toLocaleUpperCase("fr-FR")}${list.slice(1)}.`));
  }
  return review;
}
