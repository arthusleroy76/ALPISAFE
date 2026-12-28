/** Une page laissée ouverte : `refresh` est appelé au retour sur l'onglet et quand `day` change. Rend l'arrêt. */
export function watchDay(day: () => string, refresh: () => void): () => void {
  let seen = day();
  const run = () => {
    seen = day();
    refresh();
  };
  const back = () => {
    if (document.visibilityState === "visible") run();
  };
  const timer = setInterval(() => {
    if (day() !== seen) run();
  }, 30_000);
  document.addEventListener("visibilitychange", back);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", back);
  };
}
