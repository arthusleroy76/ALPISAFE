"use client";

import Link from "next/link";
import { useParcours } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { useTrackRead } from "@/features/preparation-sorties/composants/parcours/useTrack";
import { facing, type Row } from "@/features/preparation-sorties/logique/groupe/facing";
import { ALTITUDE_MAX, ANSWERS, CLIMB_MAX, notesOf, ROLES, SKILLS, withPerson, type PersonNotes } from "@/features/preparation-sorties/logique/groupe/group";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { GRADE_MAX } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { scalesFor, type ScaleId } from "@/features/preparation-sorties/logique/sortie/scales";
import { frGroupe as t } from "@/shared/i18n/fr-groupe";
import "./group.css";

function Metres({ label, value, max, onChange }: { label: string; value: number | undefined; max: number; onChange: (value: number | undefined) => void }) {
  return (
    <div className="field">
      <label>{label}
        <input
          type="text" inputMode="numeric" autoComplete="off" placeholder={t.unset} value={value ?? ""}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            if (!digits) onChange(undefined);
            else if (Number(digits) <= max) onChange(Number(digits));
          }}
        />
      </label>
    </div>
  );
}

function Person({ outing, name }: { outing: SavedOuting; name: string }) {
  const { update } = useParcours();
  const person = notesOf(outing.prep?.group, name);
  const set = (patch: PersonNotes) => update((now) => withPerson(now, name, patch));
  const scales = scalesFor(outing.rating.activity);
  const scale = person.scale ?? (outing.rating.scale || scales[0]?.id);
  // Une cotation notée reste lisible quand l'activité de la sortie change.
  const gradable = scales.length > 0 || !!person.grade;
  return (
    <li>
      <details>
        <summary>{name}</summary>
        <div className="group-fields">
          <Metres label={t.climb} value={person.climbM} max={CLIMB_MAX} onChange={(climbM) => set({ climbM })} />
          <Metres label={t.altitude} value={person.altitudeM} max={ALTITUDE_MAX} onChange={(altitudeM) => set({ altitudeM })} />
          {scales.length > 1 && (
            <div className="field">
              <label>{t.scale}
                <select value={scale} onChange={(event) => set({ scale: event.target.value as ScaleId, grade: undefined })}>
                  {scales.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            </div>
          )}
          {gradable ? (
            <div className="field">
              <label>{t.grade}
                <input type="text" autoComplete="off" maxLength={GRADE_MAX} placeholder={t.unset} value={person.grade ?? ""} onChange={(event) => set({ grade: event.target.value, scale: scale || undefined })} />
              </label>
            </div>
          ) : <p className="hint">{t.noActivityGrade}</p>}
          {SKILLS.map((skill) => (
            <div className="field" key={skill}>
              <label>{t.skills[skill]}
                <select value={person[skill] ?? ""} onChange={(event) => set({ [skill]: ANSWERS.find((answer) => answer === event.target.value) })}>
                  <option value="">{t.unset}</option>
                  {ANSWERS.map((answer) => <option key={answer} value={answer}>{t.answers[answer]}</option>)}
                </select>
              </label>
            </div>
          ))}
          <fieldset>
            <legend>{t.rolesLegend}</legend>
            <ul className="prep-checks">
              {ROLES.map((role) => (
                <li key={role}>
                  <label>
                    <input
                      type="checkbox" checked={person.roles?.includes(role) ?? false}
                      onChange={(event) => set({ roles: ROLES.filter((other) => (other === role ? event.target.checked : person.roles?.includes(other))) })}
                    />
                    <span>{t.roles[role]}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </div>
      </details>
    </li>
  );
}

function Facing({ row, id }: { row: Row; id: string }) {
  return (
    <li>
      {row.course && <p>{row.course}{row.go && <> <Link href={row.go === "terrain" ? `${prepHref("conditions", id)}#prep-track-terrain` : prepHref("lieu", id)} prefetch={false}>{t.go[row.go]}</Link></>}</p>}
      {row.missing && <p>{row.missing}</p>}
      {row.noted.length > 0 && <ul>{row.noted.map((line) => <li key={line}>{line}</li>)}</ul>}
      {row.note && <p>{row.note}</p>}
      {row.source && <p><a href={row.source.url} target="_blank" rel="noopener">{row.source.label}</a></p>}
    </li>
  );
}

export default function GroupBlock({ outing }: { outing: SavedOuting }) {
  const { track, failed } = useTrackRead(outing.main?.text ?? null);
  const { participants } = outing.details;
  const rows = facing(outing, failed ? null : track ?? undefined);
  return (
    <div className="group-body">
      <p className="hint">{t.optional}</p>
      <p className="hint">{t.local}</p>
      {participants.length === 0 ? <p>{t.empty}</p> : (
        <>
          <h3>{t.persons}</h3>
          <ul className="group-people">{participants.map((name) => <Person key={name} outing={outing} name={name} />)}</ul>
          <p className="hint">{t.done}</p>
          <h3>{t.facing}</h3>
          <p className="hint">{t.notComplete}</p>
          <ul className="group-rows">{rows.map((row) => <Facing key={row.id} row={row} id={outing.id} />)}</ul>
        </>
      )}
      <p className="hint">{t.noHealth}</p>
    </div>
  );
}
