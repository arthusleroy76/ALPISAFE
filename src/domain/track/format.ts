const whole = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const UNIT_SPACE = " ";

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${whole.format(meters)}${UNIT_SPACE}m` : `${oneDecimal.format(meters / 1000)}${UNIT_SPACE}km`;
}

export function formatElevation(meters: number | null): string {
  return meters === null ? "—" : `${whole.format(meters)}${UNIT_SPACE}m`;
}

/** Raideur signée du chemin (%), ex. « montée de 18 % » : c'est la raideur du chemin, pas la pente du terrain. */
export function formatGradient(percent: number): string {
  const rounded = Math.round(Math.abs(percent));
  if (rounded === 0) return `plat${UNIT_SPACE}(0${UNIT_SPACE}%)`;
  return `${percent > 0 ? "montée" : "descente"} de ${rounded}${UNIT_SPACE}%`;
}

/** Durée écoulée, à la minute près : pas arrondie à un pas de 5 minutes, ce n'est pas une estimation. */
export function formatElapsed(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes).padStart(2, "0")}`;
}
