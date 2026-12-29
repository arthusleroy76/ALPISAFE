/**
 * Boutons qui se déforment sous la souris ou le stylet : ce script ne pose que des variables CSS en ligne (React réécrit le
 * contenu des boutons, on n'y ajoute aucun nœud). Les formes sont dans `globals.css`.
 */
const BOUTONS = ".button, .theme-toggle, .chip-button";
/** Jusqu'où la goutte suit le pointeur hors du bouton, en pixels. */
const PORTEE = 24;
/** Part de l'écart au bord que la perle parcourt : au-delà, elle se détacherait de la pilule. */
const TRAINE = .75;

export function brancher(): () => void {
  const survol = window.matchMedia("(hover: hover)");
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ecoute = new AbortController();
  let actif: HTMLElement | null = null;
  let point = { x: 0, y: 0 };
  let image = 0;

  const eteint = (bouton: Element) => bouton.matches(':disabled, [aria-disabled="true"]') || bouton.querySelector("input:disabled") !== null;
  const poser = (bouton: HTMLElement, variables: Record<string, string>) => {
    for (const [nom, valeur] of Object.entries(variables)) bouton.style.setProperty(nom, valeur);
  };

  /** Retour à la pilule : la perle revient au centre, le calque s'efface après le rebond. */
  const lacher = () => {
    cancelAnimationFrame(image);
    image = 0;
    if (!actif) return;
    const { offsetWidth: l, offsetHeight: h } = actif;
    poser(actif, { "--gx": "0", "--gy": "0", "--px": `${l / 2}px`, "--py": `${h / 2}px`, "--perle": `${h * .45}px`, "--tient": "0", "--delai": ".55s" });
    actif.style.removeProperty("--goutte-filtre");
    actif = null;
  };

  const suivre = () => {
    image = 0;
    if (!actif) return;
    const cadre = actif.getBoundingClientRect();
    const dx = point.x - Math.min(Math.max(point.x, cadre.left), cadre.right);
    const dy = point.y - Math.min(Math.max(point.y, cadre.top), cadre.bottom);
    const ecart = Math.hypot(dx, dy);
    if (!actif.isConnected || ecart > PORTEE || eteint(actif)) return lacher();
    const x = point.x - cadre.left - dx * (1 - TRAINE);
    const y = point.y - cadre.top - dy * (1 - TRAINE);
    const borne = (v: number) => Math.min(Math.max(v, -1), 1).toFixed(2);
    const h = actif.offsetHeight;
    poser(actif, {
      "--bw": `${actif.offsetWidth}px`, "--bh": `${h}px`, "--px": `${x.toFixed(1)}px`, "--py": `${y.toFixed(1)}px`,
      "--gx": borne(((point.x - cadre.left) / cadre.width) * 2 - 1), "--gy": borne(((point.y - cadre.top) / cadre.height) * 2 - 1),
      // La perle maigrit en s'éloignant : c'est la pointe.
      "--perle": `${(h * .56 * (1 - ecart / (PORTEE * 1.6))).toFixed(1)}px`,
      "--tient": "1", "--delai": "0s", "--goutte-filtre": "url(#as-goutte)",
    });
  };

  const bouge = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !survol.matches || calme.matches) return lacher();
    const vise = event.target instanceof Element ? event.target.closest<HTMLElement>(BOUTONS) : null;
    if (vise && vise !== actif && !vise.closest(".accueil") && !eteint(vise)) {
      lacher();
      actif = vise;
    }
    if (!actif) return;
    point = { x: event.clientX, y: event.clientY };
    image ||= requestAnimationFrame(suivre);
  };

  const options = { signal: ecoute.signal, passive: true };
  document.addEventListener("pointerover", bouge, options);
  document.addEventListener("pointermove", bouge, options);
  // Le pointeur quitte la fenêtre : plus aucun mouvement n'arrivera.
  document.addEventListener("pointerout", (event) => { if (!event.relatedTarget) lacher(); }, options);
  calme.addEventListener("change", lacher, { signal: ecoute.signal });
  return () => {
    lacher();
    ecoute.abort();
  };
}
