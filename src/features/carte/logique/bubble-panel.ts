/**
 * Sur téléphone, une bulle posée sur la carte replie le panneau, puis le rouvre. Seulement si c’est elle qui l’avait
 * replié. `collapsed` est ce souvenir : la fermeture l’efface toujours, même après un passage en paysage.
 */
export function bubblePanel(collapsed: boolean, { open, desktop, peek }: { open: boolean; desktop: boolean; peek: boolean }): { collapsed: boolean; action: "collapse" | "restore" | null } {
  if (open) return !desktop && !peek ? { collapsed: true, action: "collapse" } : { collapsed, action: null };
  return { collapsed: false, action: collapsed && !desktop && peek ? "restore" : null };
}
