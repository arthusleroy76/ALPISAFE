/**
 * Le titre dans le ciel : fixe en haut à gauche tant que la 3D bouge, découpé selon la crête, il descend au
 * défilement et se couche derrière les montagnes. Il reste du texte : seul son dessin change.
 */
import type { Stop } from "@/features/accueil/logique/journey";
import { openingShift, sunDip, TITLE_DROP, type Ridge } from "@/features/accueil/logique/skyline";
import type { MountainScene } from "./mountain-scene";

/** Rien ne dépasse : le titre reste dans l'arbre d'accessibilité, seul son dessin disparaît. */
const HIDDEN_CLIP = "polygon(0 0, 0 0, 0 0)";
/** Le découpage monte aussi longtemps que la toile apparaît. */
const RISE_MS = 1100;
/** Hauteur d'une ligne au-dessus de sa ligne de base, au-delà de sa moitié, en corps (métriques d'Inter). */
const BASELINE = 0.363;

export function createTitleHorizon(root: HTMLElement) {
  const place = root.querySelector<HTMLElement>(".hero-place")!;
  const block = root.querySelector<HTMLElement>(".hero-titre")!;
  const title = block.querySelector("h1")!;
  let box = { left: 0, top: 0, width: 0, height: 0, em: 0 };
  let screen = 0;
  let risen: number | null = null;
  let drawn = "";
  /** Fenêtre très basse ou très agrandie : `accueil.css` laisse le titre dans le flux, entier. */
  let fixed = false;

  const write = (clip: string) => {
    if (title.style.clipPath !== clip) title.style.clipPath = clip;
  };

  /** Sans 3D animée : le titre revient entier, dans le flux. */
  function clear() {
    title.style.removeProperty("clip-path");
    for (const name of ["translate", "pointer-events", "--traduction"]) block.style.removeProperty(name);
    place.style.removeProperty("height");
    risen = null;
    drawn = "";
  }

  return {
    clear,
    /** Après une mise en page : place du titre en haut de page, et décalage des montagnes qui cache le bas du dernier mot. */
    measure(scene: MountainScene, opening: Stop, height: number) {
      fixed = getComputedStyle(block).position === "fixed";
      if (!fixed) {
        clear();
        scene.shiftOpening(0);
        return;
      }
      // Sorti du flux, le bloc garde sa place : ni le premier bouton ni « Défile » ne bougent.
      place.style.height = `${block.offsetHeight}px`;
      const [at, own, inside] = [place, block, title].map((element) => element.getBoundingClientRect());
      const left = at.left + inside.left - own.left;
      const top = at.top + window.scrollY + inside.top - own.top;
      const em = parseFloat(getComputedStyle(title).fontSize);
      box = { left, top, width: inside.width, height: inside.height, em };
      screen = height;
      drawn = "";
      const word = title.querySelector(".kinetic-mot:last-child")!.getBoundingClientRect();
      const x = left + word.left - inside.left;
      const pad = Math.round(em);
      scene.shiftOpening(openingShift(
        scene.openingRidge(opening, left - pad, left + inside.width + pad),
        { left: x, right: x + word.width, baseline: top + word.top - inside.top + word.height / 2 + BASELINE * em, em },
        height * 0.25,
      ));
    },
    /** Après chaque image ; rend vrai tant que le découpage monte encore. */
    draw(scene: MountainScene, stop: Stop, view: string, time: number): boolean {
      if (!fixed) return false;
      // La traduction s'efface dès le départ : ni le titre qui descend ni le bouton qui monte ne la croisent.
      const faded = Math.max(0, 1 - window.scrollY / (screen * 0.08)).toFixed(2);
      if (block.style.getPropertyValue("--traduction") !== faded) {
        block.style.setProperty("--traduction", faded);
        // Effacée, elle ne retient plus la souris qui tourne le relief.
        block.style.pointerEvents = Number(faded) ? "" : "none";
      }
      const dip = sunDip(stop.along);
      if (dip >= 1) {
        risen = 0;
        write(HIDDEN_CLIP);
        return false;
      }
      risen ??= time;
      const rise = Math.min(1, (time - risen) / RISE_MS);
      const key = `${view} ${rise.toFixed(3)}`;
      if (key === drawn) return rise < 1;
      drawn = key;
      const drop = dip * TITLE_DROP * screen;
      const moved = drop ? `0 ${drop.toFixed(1)}px` : "";
      if (block.style.translate !== moved) block.style.translate = moved;
      const { left, top, width, height, em } = box;
      // Marge : ombre portée et lettres qui se soulèvent sous la souris.
      const pad = Math.round(em);
      const floor = height + pad;
      // À l'apparition, la crête monte depuis le bas du titre au lieu de le couper net.
      const waiting = (1 - rise * rise * (3 - 2 * rise)) * (height + 2 * pad);
      const ridge: Ridge = scene.ridge(left - pad, left + width + pad);
      const edge = ridge.map(([x, y]) => [x - left, Math.min(floor, Math.max(-pad, y - top - drop + waiting))]);
      const [first, last] = [edge[0], edge.at(-1)!];
      // Les bouts se prolongent jusqu'aux marges : rien ne coupe le titre à la verticale.
      const [from, to] = [Math.min(first[0], -pad), Math.max(last[0], width + pad)];
      const points = [[from, -pad], [to, -pad], [to, last[1]], ...edge.reverse(), [from, first[1]]];
      write(edge.every(([, y]) => y <= -pad) ? HIDDEN_CLIP : `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`);
      return rise < 1;
    },
  };
}
