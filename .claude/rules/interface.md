---
paths:
  - "src/ui/**/*.{tsx,css}"
  - "src/features/**/composants/**/*.tsx"
  - "src/app/**/*.tsx"
---

# Changement visible à l'écran

- Regarde l'écran modifié en trois largeurs : téléphone (412 px, le projet `mobile` de Playwright), tablette (768 px, le seuil des styles) et ordinateur (1280 px), en thème clair et sombre. Une seule largeur cassée suffit à dire que le lot n'est pas fini.
- Essaie les interactions touchées au doigt et au clavier, avec un texte long, une liste vide et une source en panne.
- Reprends les couleurs, polices et composants de `docs/design-system.md` et de `src/ui`. Un nouveau style se propose avant de se coder.
- Dans le rapport, écris les largeurs réellement regardées. Celles que tu n'as pas pu ouvrir sont « non vérifiées ».
