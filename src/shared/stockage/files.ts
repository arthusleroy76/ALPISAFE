/** Donne un fichier fabriqué dans le navigateur à la personne : rien ne passe par un serveur. */
export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Certains navigateurs lisent l'adresse après le clic : on la libère un peu plus tard.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Vrai si l'appareil sait partager ce fichier par son propre menu ; sans fichier, une page HTML. */
export function canShareFile(file?: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
  return navigator.canShare({ files: [file ?? new File(["x"], "fiche.html", { type: "text/html" })] });
}

/**
 * Le menu de partage, sinon le téléchargement. `canShare` peut répondre oui et `share` refuser quand même
 * (`NotAllowedError`) : tout échec autre qu'un menu fermé finit en fichier téléchargé.
 */
export async function shareOrDownload(file: File, title: string): Promise<"shared" | "downloaded" | "cancelled"> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ title, files: [file] });
      return "shared";
    } catch (error) {
      if ((error as Error).name === "AbortError") return "cancelled";
      console.warn("Partage refusé", error);
    }
  }
  downloadFile(file);
  return "downloaded";
}
