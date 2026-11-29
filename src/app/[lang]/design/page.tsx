import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import type { Metadata } from "next";
import { ContourArt } from "@/components/ContourArt";
import { ACTIVE_DIRECTION, directions, themeCss, type Direction } from "@/design/tokens";
import "./design.css";

export const metadata: Metadata = { title: "Directions visuelles (document de travail)", robots: { index: false, follow: false } };

const LETTERS = ["A", "B", "C"];
const TRACE = "M18 168 C60 150 72 118 104 122 S150 96 168 70 S214 52 232 30";
const PROFILE = "M0 52 L22 46 L44 40 L66 28 L88 30 L110 14 L132 8 L154 18 L176 34 L198 40 L220 52";

function HomeMock() {
  return (
    <div className="mock mock-home">
      <div className="mock-bar"><b>AlpiSafe</b><span>Carte</span><span>Sources</span></div>
      <div className="mock-hero">
        <ContourArt className="mock-art" />
        <p className="mock-title">Lis la montagne avant d’y aller.</p>
        <p className="mock-lead">Carte 2D et 3D, ta trace, son profil.</p>
      </div>
      <div className="mock-cards">
        <div className="mock-card"><b>Explorer les Alpes</b><span className="mock-button">Ouvrir la carte</span></div>
        <div className="mock-card"><b>Préparer une sortie</b><span className="mock-button ghost">Ma trace</span></div>
        <div className="mock-card soon"><b>Matériel d’occasion</b><small>En préparation</small></div>
      </div>
    </div>
  );
}

function MapMock() {
  return (
    <div className="mock mock-map">
      <div className="mock-canvas">
        <ContourArt className="mock-art" />
        <svg viewBox="0 0 260 200" className="mock-trace" aria-hidden="true">
          <path d={TRACE} className="casing" /><path d={TRACE} className="line" />
          <circle cx="18" cy="168" r="8" className="start" /><circle cx="232" cy="30" r="8" className="end" />
          <circle cx="150" cy="95" r="9" className="cursor" />
        </svg>
        <div className="mock-seg left"><span className="on">Topo Alpes</span><span>IGN topo</span></div>
        <div className="mock-seg right"><span>2D</span><span className="on">3D</span></div>
      </div>
      <div className="mock-panel">
        <p className="mock-h">Boucle fictive</p>
        <div className="mock-stats"><div><small>Distance</small><b>7,4 km</b></div><div><small>Montée</small><b>+ 640 m</b></div></div>
        <svg viewBox="0 0 220 60" className="mock-profile" aria-hidden="true"><path d={`${PROFILE} L220 60 L0 60Z`} className="area" /><path d={PROFILE} className="line" /><line x1="110" x2="110" y1="0" y2="60" className="mark" /></svg>
      </div>
    </div>
  );
}

function SheetMock() {
  return (
    <div className="mock mock-sheet">
      <p className="mock-fiction">Données fictives, ne pas utiliser pour une sortie</p>
      <p className="mock-h">Col de l’Exemple par la combe imaginaire</p>
      <p className="mock-meta">Alpinisme · Cotation publiée : <b>non coté</b></p>
      <div className="mock-stats"><div><small>Montée</small><b>+ 980 m</b></div><div><small>Distance</small><b>9,2 km</b></div><div><small>Source datée</small><b>06/2019</b></div></div>
      <ul className="mock-flags">
        <li className="flag-danger"><span aria-hidden="true">■</span> Fermeture documentée : accès bas</li>
        <li className="flag-warn"><span aria-hidden="true">▲</span> Information ancienne : point d’eau</li>
        <li className="flag-info"><span aria-hidden="true">●</span> À vérifier : ouverture du refuge</li>
      </ul>
      <div className="mock-grades" aria-label="Exemple de cotations">
        <span>F</span><span className="g2">PD</span><span className="g3">AD</span><span className="g4">D</span><span className="g0">Non coté</span>
      </div>
      <span className="mock-button">Préparer cette sortie</span>
    </div>
  );
}

const SWATCHES = (d: Direction) => (["bg", "surface", "ink", "accent", "trace", "thread", "warn", "danger"] as const).map((key) => [key, d.light[key], d.dark[key]] as const);

export default function DesignPage() {
  return (
    <div className="design">
      <style dangerouslySetInnerHTML={{ __html: directions.map((d) => themeCss(d.id, `.dir-${d.id}`)).join("\n") }} />
      <div className="design-intro">
        <h1>Trois directions visuelles</h1>
        <p>Document de travail : accueil, carte et fiche itinéraire pour chaque direction. Le bouton de thème en haut bascule clair et sombre. Les fiches utilisent des données fictives.</p>
      </div>
      {directions.map((d, i) => (
        <section key={d.id} className={`direction dir-${d.id}`} aria-labelledby={`dir-${d.id}`} data-direction={d.id}>
          <h2 id={`dir-${d.id}`}>{LETTERS[i]}. {d.name}{d.id === ACTIVE_DIRECTION && <small> appliquée provisoirement</small>}</h2>
          <p>{d.summary}</p>
          <div className="mocks"><HomeMock /><MapMock /><SheetMock /></div>
          <ul className="swatches">
            {SWATCHES(d).map(([key, light, dark]) => (
              <li key={key}><span style={{ background: `var(--as-${key})` }} /><code>{key}</code><small>{light} · {dark}</small></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
