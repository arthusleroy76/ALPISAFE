"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useEffectiveTheme } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui/Icon";
import { mountHome, type HomeController, type HomeStatus } from "./home-controller";
import { sceneColors } from "./scene-colors";

/** Fil rouge fixe, posé sur les courbes de niveau quand la 3D n'est pas là. En pourcentage de la scène :
 * il descend jusqu'au bas, au milieu, là où le fil de page prend le relais. */
const STILL_THREAD = "M72 10C63 20 84 31 76 43S56 52 61 66S74 84 50 100";

const TURN_STEP = 15;

type Props = { backdrop: ReactNode; intro: ReactNode; entries: ReactNode; story: ReactNode };

export function HomeExperience({ backdrop, intro, entries, story }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const controller = useRef<HomeController | null>(null);
  const [status, setStatus] = useState<HomeStatus>("pending");
  const theme = useEffectiveTheme();

  useEffect(() => {
    const instance = mountHome(root.current!, { colors: sceneColors("light"), onStatus: setStatus });
    controller.current = instance;
    return () => {
      instance.dispose();
      controller.current = null;
    };
  }, []);

  // Déclaré après le montage : le thème effectif est appliqué avant que la scène arrive.
  useEffect(() => {
    controller.current?.setColors(sceneColors(theme));
  }, [theme]);

  return (
    <div ref={root} className="accueil" data-scene="pending">
      <section className="hero" aria-labelledby="accroche">
        <div className="hero-stage" aria-hidden="true">
          {backdrop}
          <svg className="hero-thread" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <path className="fil-halo" d={STILL_THREAD} />
            <path className="fil-lueur" d={STILL_THREAD} />
            <path className="fil-coeur" d={STILL_THREAD} />
          </svg>
          <div className="scene-3d" />
        </div>
        <div className="hero-body">
          {intro}
          {/* Sur téléphone, commandes et source se lisent sur le massif ; sur grand écran, `order` les envoie en bas. */}
          <div className="hero-outils">
            {status === "ready" ? (
              <div className="tourner" role="group" aria-label="Rotation du relief">
                <span aria-hidden="true">Glisse pour tourner</span>
                <button type="button" aria-label="Tourner le relief vers la gauche" onClick={() => controller.current?.turnBy(-TURN_STEP)}>
                  <Icon name="rotateLeft" />
                </button>
                <button type="button" aria-label="Tourner le relief vers la droite" onClick={() => controller.current?.turnBy(TURN_STEP)}>
                  <Icon name="rotateRight" />
                </button>
              </div>
            ) : null}
            <p className="hero-credit">
              Écrins d’après <a href="https://mapterhorn.com/attribution">© Mapterhorn et ses sources</a>, hauteurs accentuées en 3D. Le fil rouge est une illustration, pas un itinéraire.
            </p>
          </div>
          {entries}
          <div className="hero-vol" aria-hidden="true" />
        </div>
      </section>
      <div className="recit">{story}</div>
      <svg className="fil" aria-hidden="true" focusable="false" preserveAspectRatio="none">
        <path className="fil-halo" />
        <path className="fil-lueur" />
        <path className="fil-coeur" />
        <circle className="fil-tete" r="6.5" />
      </svg>
    </div>
  );
}
