"use client";

import { Checks, Choices, entries } from "./Choices";
import { DIFFICULTIES, SIGNS, type ObservationInput, type Sign } from "@/features/communaute/logique/observation";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

export type Change = (patch: Partial<ObservationInput>) => void;

const ANSWERS = [["yes", t.yes], ["no", t.no], ["none", t.notLooked]] as const;
const NOT_LOOKED = ["none", t.notLooked] as const;

function Details({ sign, input, onChange }: { sign: Sign; input: ObservationInput; onChange: Change }) {
  const { avalanche, snow } = input;
  const change = (patch: Partial<ObservationInput["avalanche"]>) => onChange({ avalanche: { ...avalanche, ...patch } });
  if (sign === "avalanche") {
    return (
      <>
        <Choices legend={t.avalancheType.legend} value={avalanche.type} options={entries(t.avalancheType.choices)} onChange={(type) => change({ type })} />
        <Choices legend={t.avalancheSize.legend} value={avalanche.size} options={entries(t.avalancheSize.choices)} onChange={(size) => change({ size })} />
        <Choices legend={t.avalancheAge.legend} value={avalanche.age} options={entries(t.avalancheAge.choices)} onChange={(age) => change({ age })} inline />
        <Choices legend={t.trigger.legend} value={avalanche.trigger} options={entries(t.trigger.choices)} onChange={(trigger) => change({ trigger })} />
      </>
    );
  }
  if (sign === "windSlab") return <Checks legend={t.windSlab.legend} values={input.windSlab} options={entries(t.windSlab.choices)} onChange={(windSlab) => onChange({ windSlab })} />;
  if (sign === "wet") return <Checks legend={t.wet.legend} values={input.wet} options={entries(t.wet.choices)} onChange={(wet) => onChange({ wet })} />;
  if (sign !== "newSnow") return null;
  return (
    <>
      <div className="field">
        <label>
          <span>{t.snow.cm}</span>
          <input type="number" inputMode="numeric" min={0} value={snow.cm ?? ""} onChange={(event) => onChange({ snow: { ...snow, cm: event.target.value === "" ? null : Math.max(0, Math.round(Number(event.target.value))) } })} />
        </label>
      </div>
      <label className="obs-check">
        <input type="checkbox" checked={snow.cm === null} onChange={() => onChange({ snow: { ...snow, cm: null } })} />
        <span>{t.unknown}</span>
      </label>
      <Choices legend={t.snow.since} value={snow.since} options={entries(t.snow.choices)} onChange={(since) => onChange({ snow: { ...snow, since } })} inline />
    </>
  );
}

export function ScreenFindings({ input, error, onChange }: { input: ObservationInput; error?: string; onChange: Change }) {
  const answer = (sign: Sign, value: "yes" | "no" | "none") => {
    const signs = { ...input.signs };
    if (value === "none") delete signs[sign];
    else signs[sign] = value;
    onChange({ signs });
  };
  return (
    <>
      {SIGNS.map((sign) => (
        <Choices
          key={sign} legend={t.signs[sign]} help={sign === "avalanche" ? t.avalancheHelp : undefined} inline
          value={input.signs[sign] ?? "none"} options={ANSWERS} onChange={(value) => answer(sign, value)} error={sign === SIGNS[0] ? error : undefined}
        >
          {input.signs[sign] === "yes" && <div className="obs-details"><Details sign={sign} input={input} onChange={onChange} /></div>}
        </Choices>
      ))}
      <Choices legend={t.visibility.legend} value={input.visibility ?? "none"} options={[...entries(t.visibility.choices), NOT_LOOKED]} onChange={(value) => onChange({ visibility: value === "none" ? null : value })} />
      <Choices legend={t.wind.legend} value={input.wind ?? "none"} options={[...entries(t.wind.choices), NOT_LOOKED]} onChange={(value) => onChange({ wind: value === "none" ? null : value })} />
      <Checks
        legend={t.difficultiesLegend} values={input.difficulties} none={t.notLooked}
        options={DIFFICULTIES.map((difficulty) => [difficulty, t.difficulties[difficulty]] as const)}
        onChange={(difficulties) => onChange({ difficulties })}
        after={{ closure: <p className="hint">{t.closureNote}</p> }}
      />
    </>
  );
}
