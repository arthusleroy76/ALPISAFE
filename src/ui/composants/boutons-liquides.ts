/**
 * Boutons qui se déforment sous la souris ou le stylet : ce script ne pose qu'un attribut et des variables en ligne (React
 * réécrit le contenu des boutons, on n'y ajoute aucun nœud).
 */
import { adopter } from "./adopter";
import { chemin, contour, PORTEE, rentrer } from "./contour-liquide";

const BOUTONS = ".button, .theme-toggle, .chip-button";
const VARIABLES = ["--forme", "--forme-trait", "--forme-dedans", "--px", "--py", "--f", "--liquide-fond", "--liquide-trait"];

/**
 * Deux calques découpés, sans texte, sous le libellé. L'image de bord déborde de 48 px sans créer de défilement. Plein ou
 * discret : une lueur un peu autour. Contour : un anneau, et le fond rentré pour ne pas doubler un voile.
 */
const CALQUES = `
[data-liquide] { isolation: isolate; border-color: transparent !important; background: transparent !important; }
[data-liquide]::before, [data-liquide]::after { content: ""; position: absolute; z-index: -1; inset: -1px; pointer-events: none; border-image: linear-gradient(var(--liquide-fond) 0 0) fill 0 / 0 / 48px; }
[data-liquide]::after { border-image-source: radial-gradient(circle 4.5rem at var(--px) var(--py), var(--halo, var(--liquide-fond)), var(--liquide-fond)); clip-path: var(--forme); }
[data-liquide].button-primary { --autour: var(--bouton-halo, var(--as-ton-normal-fond)); --halo: color-mix(in srgb, var(--autour) 45%, var(--liquide-fond)); }
[data-liquide].button-primary[data-tone] { --autour: var(--ton-fond); --halo: var(--ton-halo); }
[data-liquide="plein"]::before { border-image-source: radial-gradient(circle calc(44px * var(--f)) at var(--px) var(--py), color-mix(in srgb, var(--autour, transparent) 30%, transparent), transparent); }
[data-liquide="contour"]::before { border-image-source: linear-gradient(var(--liquide-trait) 0 0); clip-path: var(--forme-trait); }
[data-liquide="contour"]::after { clip-path: var(--forme-dedans); }
`;

/** Ressort amorti : `v` la position, `dv` la vitesse. */
type Ressort = { v: number; dv: number };
type Etat = { x: Ressort; y: Ressort; force: Ressort; viseX: number; viseY: number; tient: boolean; agite: number; phase: number };

function avancer(r: Ressort, vise: number, raideur: number, amorti: number, dt: number) {
  r.dv += ((vise - r.v) * raideur * raideur - r.dv * 2 * amorti * raideur) * dt;
  r.v += r.dv * dt;
}

const eteint = (bouton: Element) => bouton.matches(':disabled, [aria-disabled="true"]') || bouton.querySelector("input:disabled") !== null;

/** Fond et trait lus sur la pilule au repos : une fonctionnalité peut les avoir surchargés. */
function peindre(bouton: HTMLElement) {
  const etat = bouton.getAttribute("data-liquide");
  bouton.removeAttribute("data-liquide");
  const { backgroundColor: fond, borderTopColor: trait } = getComputedStyle(bouton);
  bouton.style.setProperty("--liquide-fond", fond);
  bouton.style.setProperty("--liquide-trait", trait);
  const plein = trait === fond || trait === "rgba(0, 0, 0, 0)";
  if (etat !== null) bouton.setAttribute("data-liquide", plein ? "plein" : "contour");
  return plein ? "plein" : "contour";
}

export function brancher(premier?: PointerEvent): () => void {
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)");
  const force = window.matchMedia("(forced-colors: active)");
  const ecoute = new AbortController();
  const gouttes = new Map<HTMLElement, Etat>();
  let image = 0;
  let avant = 0;
  if (!adopter(CALQUES)) return () => {};

  const ranger = (bouton: HTMLElement) => {
    gouttes.delete(bouton);
    tailles.unobserve(bouton);
    bouton.removeAttribute("data-liquide");
    for (const nom of VARIABLES) bouton.style.removeProperty(nom);
  };
  const toutRanger = () => [...gouttes.keys()].forEach(ranger);

  const dessiner = (bouton: HTMLElement, e: Etat) => {
    const { offsetWidth: l, offsetHeight: h } = bouton;
    const rond = l <= h * 1.2;
    const onde = bouton.matches(".button-primary") ? 0 : rond ? .4 : 1.2;
    // Un bouton rond bouge à peine.
    const dehors = contour({ l, h, x: e.x.v, y: e.y.v, force: e.force.v * (rond ? .4 : 1), vague: onde * e.agite, phase: e.phase });
    const trait = chemin(rentrer(dehors, 1.3));
    bouton.style.setProperty("--forme", `path("${chemin(dehors)}")`);
    bouton.style.setProperty("--forme-trait", `path(evenodd, "${chemin(dehors)}${trait}")`);
    bouton.style.setProperty("--forme-dedans", `path("${chemin(rentrer(dehors, 1))}")`);
    // 48 px : le débord des calques, d'où part leur dégradé.
    bouton.style.setProperty("--px", `${(e.x.v + 48).toFixed(1)}px`);
    bouton.style.setProperty("--py", `${(e.y.v + 48).toFixed(1)}px`);
    // La lueur autour se rétracte avec la forme.
    bouton.style.setProperty("--f", Math.min(Math.max(e.force.v, 0), 1).toFixed(2));
  };

  const boucle = (maintenant: number) => {
    const dt = Math.min(Math.max((maintenant - avant) / 1000, 0), .034);
    avant = maintenant;
    let bouge = false;
    for (const [bouton, e] of gouttes) {
      if (!bouton.isConnected || eteint(bouton) || bouton.matches(":focus-visible")) {
        ranger(bouton);
        continue;
      }
      const vise = e.tient ? 1 : 0;
      // Deux pas par image : le ressort reste stable même quand le navigateur saute des images.
      for (let i = 0; i < 2; i++) {
        avancer(e.force, vise, 18, .34, dt / 2);
        avancer(e.x, e.viseX, 30, .7, dt / 2);
        avancer(e.y, e.viseY, 30, .7, dt / 2);
      }
      e.agite = Math.max(0, e.agite - dt / .9);
      e.phase += dt * 6;
      const pose = Math.abs(e.force.v - vise) < .01 && Math.abs(e.force.dv) < .1 && Math.hypot(e.x.dv, e.y.dv) < 4 && !e.agite;
      if (pose && !e.tient) ranger(bouton);
      else {
        dessiner(bouton, e);
        bouge ||= !pose;
      }
    }
    image = bouge ? requestAnimationFrame(boucle) : 0;
  };

  const reveiller = () => {
    if (image || !gouttes.size) return;
    avant = performance.now();
    image = requestAnimationFrame(boucle);
  };

  const tailles = new ResizeObserver(reveiller);
  // Le même bouton peut changer de rôle sous un pointeur immobile (« Continuer » d'une étape à l'autre).
  const roles = new MutationObserver((changements) => {
    for (const bouton of new Set(changements.map((c) => c.target as HTMLElement))) if (gouttes.has(bouton)) peindre(bouton);
    reveiller();
  });
  const lacher = () => {
    for (const e of gouttes.values()) e.tient = false;
    reveiller();
  };

  const bouge = (event: PointerEvent) => {
    if (event.pointerType === "touch" || calme.matches || force.matches) return toutRanger();
    let vise = event.target instanceof Element ? event.target.closest<HTMLElement>(BOUTONS) : null;
    if (vise && (vise.closest(".accueil") || eteint(vise) || vise.matches(":focus-visible"))) vise = null;
    for (const [bouton, e] of gouttes) {
      if (!e.tient || bouton === vise) continue;
      // Hors de tout bouton, la pointe suit encore un peu le pointeur.
      const cadre = bouton.getBoundingClientRect();
      const x = event.clientX - cadre.left;
      const y = event.clientY - cadre.top;
      const r = Math.min(cadre.width, cadre.height) / 2;
      const ecart = Math.hypot(x - Math.min(Math.max(x, r), cadre.width - r), y - Math.min(Math.max(y, r), cadre.height - r)) - r;
      if (vise || ecart > PORTEE) e.tient = false;
      else Object.assign(e, { viseX: x, viseY: y, agite: 1 });
    }
    if (vise) {
      const cadre = vise.getBoundingClientRect();
      const x = event.clientX - cadre.left;
      const y = event.clientY - cadre.top;
      let e = gouttes.get(vise);
      if (!e) {
        e = { x: { v: x, dv: 0 }, y: { v: y, dv: 0 }, force: { v: 0, dv: 0 }, viseX: x, viseY: y, tient: true, agite: 1, phase: 0 };
        gouttes.set(vise, e);
        vise.setAttribute("data-liquide", peindre(vise));
        dessiner(vise, e);
        tailles.observe(vise);
        roles.observe(vise, { attributeFilter: ["class", "data-tone", "aria-pressed", "aria-disabled", "disabled"] });
      }
      Object.assign(e, { viseX: x, viseY: y, tient: true, agite: 1 });
    }
    reveiller();
  };

  const options = { signal: ecoute.signal, passive: true };
  document.addEventListener("pointerover", bouge, options);
  document.addEventListener("pointermove", bouge, options);
  // Le pointeur quitte la fenêtre : plus aucun mouvement n'arrivera.
  document.addEventListener("pointerout", (event) => { if (!event.relatedTarget) lacher(); }, options);
  document.addEventListener("focusin", reveiller, options);
  // Un clic peut choisir ou désactiver le bouton : relire ses couleurs une fois React passé.
  document.addEventListener("click", () => requestAnimationFrame(() => {
    for (const [bouton, e] of gouttes) {
      peindre(bouton);
      e.agite = 1;
    }
    reveiller();
  }), options);
  calme.addEventListener("change", toutRanger, { signal: ecoute.signal });
  force.addEventListener("change", toutRanger, { signal: ecoute.signal });
  if (premier) bouge(premier);
  return () => {
    cancelAnimationFrame(image);
    toutRanger();
    tailles.disconnect();
    roles.disconnect();
    ecoute.abort();
  };
}
