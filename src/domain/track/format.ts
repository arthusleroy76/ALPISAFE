const whole = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const UNIT_SPACE = " ";

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${whole.format(meters)}${UNIT_SPACE}m` : `${oneDecimal.format(meters / 1000)}${UNIT_SPACE}km`;
}

export function formatElevation(meters: number | null): string {
  return meters === null ? "—" : `${whole.format(meters)}${UNIT_SPACE}m`;
}
