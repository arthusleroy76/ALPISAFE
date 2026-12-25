// Caractères de contrôle que XML refuse (tabulation et fins de ligne exceptées).
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Un texte saisi ou lu dans un fichier reste du texte, dans un GPX comme dans une page. */
export const escapeMarkup = (value: string) => value.replace(FORBIDDEN, "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
