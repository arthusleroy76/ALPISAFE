"use client";

import { useState } from "react";
import { Fusion } from "@/ui/composants/Fusion";
import { More } from "@/ui/composants/More";
import { Segmented } from "@/ui/composants/Segmented";

/** Les deux groupes à bascule de la page (un choix exclusif, puis plusieurs choix qui se soudent) et le « i » dans une ligne de texte. */
export function DemoBoutons() {
  const [vue, setVue] = useState<"liste" | "carte" | "profil">("liste");
  const [filtres, setFiltres] = useState<string[]>(["Ski"]);
  return (
    <div className="demo-groupes">
      <Segmented legend="Vue (démonstration)" value={vue} onChange={setVue} options={[{ value: "liste", label: "Liste" }, { value: "carte", label: "Carte" }, { value: "profil", label: "Profil" }]} />
      <div className="demo-filtres" role="group" aria-label="Activités (démonstration)" data-choix="multiple">
        <Fusion />
        {["Randonnée", "Alpinisme", "Ski", "Raquettes"].map((nom) => (
          <button key={nom} type="button" className="button button-petit" aria-pressed={filtres.includes(nom)}
            onClick={() => setFiltres((now) => (now.includes(nom) ? now.filter((n) => n !== nom) : [...now, nom]))}>
            {nom}
          </button>
        ))}
      </div>
      <p className="hint">Une aide dans une ligne de texte <More label="Bouton d’information (démonstration)">Le disque reste petit pour ne pas écarter les lignes ; la zone d’appui fait 44 px.</More></p>
    </div>
  );
}
