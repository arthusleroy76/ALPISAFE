# Refuges notés dans la sortie (note courte)

Date : 2 décembre 2026. Suite des refuges (`2026-12-01-refuges-design.md`, « pas fait : ajout à la sortie ou à la fiche »).

**But** : garder les refuges qui comptent pour la sortie, et les retrouver dans la fiche imprimée.
**Conception** : `KeptHut` (nom, type, altitude, places, état écrit, lien refuges.info, jour de la copie), `keepHut` / `removeHut` / `readHuts` / `describeHut` dans `src/domain/outing/huts.ts`. 20 refuges au plus, un même refuge une seule fois. Le bouton « Noter dans ma sortie » est dans la fiche d'un refuge, seulement quand une trace est ouverte. La liste est dans l'étape Itinéraire ; elle est enregistrée avec la sortie (absente des anciennes sorties : liste vide).
**Fiche exportée** : section « Refuges et abris notés » : faits, jour de la copie, rappel que ce n'est pas un refuge ouvert, attribution CC BY-SA 2.0.
**Contre-objectifs** : jamais « ouvert » ni « praticable » ; un état absent reste « inconnu ». Aucun texte des contributeurs, aucune coordonnée, aucun lien dans le fichier (la fiche n'en porte pas).
**Mes appels** : copier seulement des faits courts (pas les textes) pour limiter la reprise de contenu sous licence à partage à l'identique ; plafond de 20.
**Repères sur la carte (même jour)** : les hébergements d'une recherche se posent sur la carte (au plus 200), une case les retire ; un toucher ouvre la fiche. Pas de couche chargée à toute la vue : rien ne part sans une recherche demandée. Repères décoratifs (`aria-hidden`), la liste porte l'accès au clavier.
**Pas fait** : autres sources.
