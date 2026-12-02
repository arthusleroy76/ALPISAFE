# Fiche imprimable (note courte)

Date : 2 décembre 2026. Demande : « la fiche » lisible et imprimable.

**Constat** : PDF A4 de la fiche d'une sortie riche (3 participants, 10 lignes de checklist, sac, variante) rendu et vu page par page. Défauts : titre « Points de passage » seul en bas de la page 1, tableau sur la suivante ; aucune marge propre.
**Changement** : `@page{size:A4;margin:14mm}`, `h2,h3{break-after:avoid}`, `thead{display:table-header-group}`, titres un peu plus serrés à l'impression. Aucun contenu ni calcul modifié.
**Résultat** : 5 pages A4 avec marges (3 sans marge : le papier n'était pas utilisable), plus de titre orphelin.
**Non vu** : Safari, Firefox, vraie imprimante. Le rendu vient de Chromium (Playwright `page.pdf`, `preferCSSPageSize`).
