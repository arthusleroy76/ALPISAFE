"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/shared/stockage/browser-store";
import { adopter } from "@/ui/composants/adopter";

/** Un seul choix : le bord avant part vite, le bord arrière suit, sans rebond (il sortirait du cadre). Plusieurs : le pâté enfle depuis zéro. */
const STYLES = `
.fusion { filter: url(#as-goutte); }
[data-fusion] { position: relative; isolation: isolate; }
[data-fusion="on"] :is([aria-pressed="true"], [aria-selected="true"], [data-on="true"]):not(i), [data-fusion="on"] label > input:checked + span { border-color: transparent; background: transparent; }
[data-fusion="on"] :is(button, label > span) { transition: color .25s var(--ease) .08s; }
.fusion i { position: absolute; border-radius: 75px; background: var(--as-accent); }
.fusion-traits b { position: absolute; width: 1px; margin-left: -.5px; background: color-mix(in srgb, var(--as-accent-ink) 55%, transparent); }
.fusion[data-sens="avant"] i { transition: left .7s var(--ease), right .4s var(--ease); }
.fusion[data-sens="arriere"] i { transition: left .4s var(--ease), right .7s var(--ease); }
.fusion[data-multiple] i { scale: 0; transition: scale .5s var(--rebond), left .5s var(--rebond), right .5s var(--rebond); }
.fusion[data-multiple] i[data-choisi] { scale: 1; }
`;

const CHOIX = '[aria-pressed], [aria-selected], label, [data-on]';
const CHOISI = '[aria-pressed="true"], [aria-selected="true"], label:has(input:checked), [data-on="true"]';

type Pate = { left: number; right: number; top: number; bottom: number; choisi: boolean };
type Trait = { left: number; top: number; height: number };
type Etat = { pates: Pate[]; traits: Trait[]; multiple: boolean; sens: "avant" | "arriere" };

/** Un pâté par choix (`multiple`), ou un seul qui glisse vers le choix coché. */
function mesurer(groupe: HTMLElement, avant: Etat | null): Etat {
  const tous = [...groupe.querySelectorAll<HTMLElement>(CHOIX)];
  const multiple = groupe.dataset.choix === "multiple";
  const { clientWidth: largeur, clientHeight: hauteur } = groupe;
  const boites = tous
    .map((el) => ({ x: el.offsetLeft, y: el.offsetTop, l: el.offsetWidth, h: el.offsetHeight, choisi: el.matches(CHOISI) }))
    .filter((b) => b.l > 0 && (multiple || b.choisi));
  const voisins = (a: (typeof boites)[number], b: (typeof boites)[number]) => a.choisi && b.choisi && Math.abs(a.y - b.y) < a.h / 2;
  const traits: Trait[] = [];
  const pates = boites.map((b, i) => {
    let gauche = b.x;
    let droite = b.x + b.l;
    const precedent = boites[i - 1];
    const suivant = boites[i + 1];
    // Deux voisins choisis débordent chacun dans l'intervalle : le filtre les soude en un pont.
    if (precedent && voisins(precedent, b)) gauche -= (b.x - precedent.x - precedent.l) / 2 + 3;
    if (suivant && voisins(b, suivant)) {
      droite += (suivant.x - droite) / 2 + 3;
      traits.push({ left: (b.x + b.l + suivant.x) / 2, top: b.y + b.h * .28, height: b.h * .44 });
    }
    return { left: gauche, right: largeur - droite, top: b.y, bottom: hauteur - b.y - b.h, choisi: b.choisi };
  });
  const ancien = avant?.pates[0];
  const sens = ancien && pates[0] && pates[0].left !== ancien.left ? (pates[0].left > ancien.left ? "avant" : "arriere") : avant?.sens ?? "avant";
  return { pates, traits, multiple, sens };
}

/**
 * Calque de fusion d'un groupe à bascule, à poser en premier enfant (après la légende d'un `fieldset`). Le groupe qui admet
 * plusieurs choix porte `data-choix="multiple"`. Sans script ou en mouvement réduit : aucun calque, les fonds restent.
 */
export function Fusion() {
  const calme = useMediaQuery("(prefers-reduced-motion: reduce)");
  const force = useMediaQuery("(forced-colors: active)");
  const repere = useRef<HTMLSpanElement>(null);
  const [etat, setEtat] = useState<Etat | null>(null);
  const dernier = useRef<Etat | null>(null);
  // Appelé après chaque rendu : ne toucher à l'état que si la mesure a changé, sinon le composant se redessine sans fin.
  const relire = useCallback(() => {
    const groupe = repere.current?.parentElement;
    if (!groupe?.hasAttribute("data-fusion")) return;
    const lu = mesurer(groupe, dernier.current);
    if (JSON.stringify(lu) === JSON.stringify(dernier.current)) return;
    dernier.current = lu;
    setEtat(lu);
  }, []);

  const anime = !calme && !force;
  useLayoutEffect(() => {
    const groupe = repere.current?.parentElement;
    // Le groupe est positionné avant la première mesure : sinon le pâté part d'ailleurs et arrive en glissant.
    if (!groupe || !anime || !adopter(STYLES)) return;
    groupe.setAttribute("data-fusion", "pret");
    relire();
    const attributs = new MutationObserver(relire);
    attributs.observe(groupe, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "aria-selected", "data-on"] });
    const tailles = new ResizeObserver(relire);
    tailles.observe(groupe);
    groupe.addEventListener("change", relire);
    return () => {
      attributs.disconnect();
      tailles.disconnect();
      groupe.removeEventListener("change", relire);
      groupe.removeAttribute("data-fusion");
    };
  }, [relire, anime]);

  // Un choix changé par le code (radio contrôlé) ne modifie aucun attribut : on relit à chaque rendu du parent.
  useEffect(() => relire());
  const actif = anime && !!etat?.pates.length;
  useLayoutEffect(() => {
    const groupe = repere.current?.parentElement;
    if (groupe?.hasAttribute("data-fusion")) groupe.setAttribute("data-fusion", actif ? "on" : "pret");
  }, [actif]);

  return (
    <>
      <span ref={repere} className="fusion" aria-hidden="true" data-sens={etat?.sens} data-multiple={etat?.multiple || undefined}>
        {actif && etat.pates.map(({ choisi, ...place }, i) => <i key={i} style={place} data-choisi={choisi || undefined} />)}
      </span>
      <span className="fusion-traits" aria-hidden="true">
        {actif && etat.traits.map((trait, i) => <b key={i} style={trait} />)}
      </span>
    </>
  );
}
