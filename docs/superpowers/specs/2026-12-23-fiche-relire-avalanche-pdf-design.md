# Page Relire : retours, bulletin d'avalanche et PDF

Conception validée par la personne le 23/12/2026.

## Pourquoi

La personne veut une fiche finale de préparation qui réunit ses retours de terrain et le danger d'avalanche publié, et pouvoir l'imprimer ou l'enregistrer en PDF. Aujourd'hui, les retours sont noyés dans « Renseigné », le bulletin lu à l'étape Conditions n'est pas gardé et aucun bouton ne lance l'impression.

## Ce qui est construit

1. **Retours et notes** : une partie à part sur la feuille Relire. Pour un retour : texte, date et âge de l'observation, lieu, source, signes notés. Puis les notes personnelles. Ces lignes quittent « Renseigné ». Toutes sont imprimées ; la page dit, à côté du bouton, que les notes personnelles le sont aussi.
2. **Bulletin d'avalanche** : la lecture d'un bulletin à l'étape Conditions garde un extrait avec la sortie.
   - Contenu : service, massif ou zone, degrés (chiffre et mot) avec leur altitude ou leur période, évolution quand elle est publiée, problèmes, altitudes et orientations, heures de publication, de validité et de lecture, licence et lien vers le bulletin complet.
   - Un extrait par service au plus ; une nouvelle lecture remplace la précédente ; un échec ne l'efface pas.
   - L'extrait vaut pour le lieu où il a été lu. Si le lieu change, il n'est plus rendu et la feuille dit qu'il faut relire le bulletin.
   - La feuille dit si le bulletin est expiré, s'il ne couvre pas le jour de la sortie, ou s'il n'a pas été lu.
   - « AlpiSafe ne l'évalue pas. Lis le bulletin d'avalanche en entier. » reste.
3. **Impression** : un bouton « Imprimer ou enregistrer en PDF » ouvre l'impression du navigateur. A4, lisible en noir et blanc, adresse du bulletin écrite en toutes lettres, date d'impression de la fiche.
4. **Hors ligne** : la même feuille se lit depuis `/fr/hors-ligne`, extrait et retours compris.

## Limites

- Aucun verdict, aucun score, aucun « sûr », aucun degré calculé ou résumé par AlpiSafe. Un degré absent est dit non fourni, jamais remplacé.
- Le texte du bulletin n'est pas réécrit : l'extrait reprend des valeurs publiées et s'annonce comme un extrait.
- La lecture d'un bulletin ne coche pas l'étape Conditions.
- La fiche de `/fr/carte?onglet=sortie` ne change pas. Des notes écrites après la sortie n'existent pas et ne sont pas ajoutées.

## Approches

- **Impression du navigateur (retenue)** : la feuille a déjà sa mise en page imprimée, aucun poids ajouté, marche hors ligne.
- PDF fabriqué par le site : une bibliothèque lourde et une seconde mise en page à tenir.
- Ajout à la fiche HTML de la carte : elle demande une trace, que le parcours n'exige pas.

## Licences

Météo-France : Licence Ouverte 2.0. SLF et Euregio : CC BY 4.0. Voir `docs/sources-et-licences.md`. Source, date et lien accompagnent chaque extrait, à l'écran comme sur papier.

## Précisé à la construction (23/12/2026)

- Un bulletin expiré garde sa zone, ses heures et son lien, sans degrés ni problèmes, comme les blocs de la carte.
- L’avis que Météo-France publie en tête de son bulletin est repris dans l’extrait.
- Un bulletin déjà expiré à la lecture, ou un point sans bulletin, ne laisse aucun extrait et n’efface pas le précédent.
- Un bulletin lu après « j’ai vérifié » retire la coche de Conditions.
- Une nouvelle lecture d’un même service remplace l’extrait même si elle vient d’un autre lieu.
