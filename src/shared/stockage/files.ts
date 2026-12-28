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
