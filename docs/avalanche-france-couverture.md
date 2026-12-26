# Avalanche en France : couverture et sources (24/12/2026)

Demande de la personne : « trouver plus de sources et des clés api et autres pour avoir ça partout en France déjà ».

## Couverture du bulletin

Essai du 24/12/2026 au soir, sur le site en ligne : une demande par massif au relais `/api/avalanche/fr`. **35 massifs sur 36 rendent un bulletin en cours**, valable jusqu'au 25/12 à 18 h (heure de Paris). La France entière (Alpes, Pyrénées, Corse) est donc déjà lisible, sans nouvelle clé.

La dernière colonne compte les postes nivo-météo situés dans le contour du massif et ayant transmis au moins une observation du 20 au 23/12/2026 (fichier public décrit plus bas).

| Zone | Numéro | Massif | Bulletin lu | Postes récents |
|---|---|---|---|---|
| Alpes du Nord | 1 | Chablais | Oui | 5 |
| Alpes du Nord | 2 | Aravis | Oui | 3 |
| Alpes du Nord | 3 | Mont-Blanc | Oui | 5 |
| Alpes du Nord | 4 | Bauges | Oui | 1 |
| Alpes du Nord | 5 | Beaufortain | Oui | 2 |
| Alpes du Nord | 6 | Haute-Tarentaise | Oui | 5 |
| Alpes du Nord | 7 | Chartreuse | Oui | 0 |
| Alpes du Nord | 8 | Belledonne | Oui | 3 |
| Alpes du Nord | 9 | Maurienne | Oui | 4 |
| Alpes du Nord | 10 | Vanoise | Oui | 9 |
| Alpes du Nord | 11 | Haute-Maurienne | Oui | 4 |
| Alpes du Nord | 12 | Grandes-Rousses | Oui | 5 |
| Alpes du Nord | 14 | Vercors | Oui | 2 |
| Alpes du Nord | 15 | Oisans | Oui | 3 |
| Alpes du Sud | 13 | Thabor | Oui | 0 |
| Alpes du Sud | 16 | Pelvoux | Oui | 3 |
| Alpes du Sud | 17 | Queyras | Oui | 2 |
| Alpes du Sud | 18 | Dévoluy | Oui | 1 |
| Alpes du Sud | 19 | Champsaur | Oui | 2 |
| Alpes du Sud | 20 | Embrunais-Parpaillon | Oui | 3 |
| Alpes du Sud | 21 | Ubaye | Oui | 2 |
| Alpes du Sud | 22 | Haut-Var Haut-Verdon | Oui | 3 |
| Alpes du Sud | 23 | Mercantour | Oui | 1 |
| Corse | 40 | Cinto-Rotondo | Oui | 0 |
| Corse | 41 | Renoso-Incudine | Oui | 0 |
| Pyrénées | 64 | Pays-Basque | Oui | 2 |
| Pyrénées | 65 | Aspe-Ossau | Oui | 0 |
| Pyrénées | 66 | Haute-Bigorre | Oui | 3 |
| Pyrénées | 67 | Aure-Louron | Oui | 2 |
| Pyrénées | 68 | Luchonnais | Oui | 3 |
| Pyrénées | 69 | Couserans | Oui | 3 |
| Pyrénées | 70 | Haute-Ariège | Oui | 1 |
| Pyrénées | 71 | Andorre | Non : Météo-France ne renvoie aucun bulletin | 0 |
| Pyrénées | 72 | Orlu-St-Barthélemy | Oui | 1 |
| Pyrénées | 73 | Capcir-Puymorens | Oui | 1 |
| Pyrénées | 74 | Cerdagne-Canigou | Oui | 0 |

**Andorre** : la notice de Météo-France la cite, mais l'API n'a rien rendu, l'archive du 23/12 contient 35 bulletins sans elle et la liste des massifs 2026 n'en a que 35. Tout indique que ce bulletin n'est plus publié là ; la raison n'est écrite nulle part. À l'écran, elle reste proposée dans la liste et mène à « pas de bulletin ». À corriger : la retirer ou renvoyer vers le service andorran, après lecture de sa page.

**Accès au bulletin, point faible trouvé** : sur `/fr/meteo/avalanche`, la liste « Ou un massif » ne propose que 4 massifs français (Mercantour, Écrins, Vanoise, Mont-Blanc), aucun dans les Pyrénées ni en Corse. Et après la recherche d'un lieu français, il faut encore choisir le massif à la main dans une liste de 36, sauf si le lieu porte exactement le nom d'un massif du bulletin.

## Ce que le bulletin contient et que l'écran ne montre pas

Contrôlé sur les 35 fichiers XML du 23/12/2026 : ces champs sont remplis pour les 35 massifs.

| Champ | Contenu | Affiché |
|---|---|---|
| `QUALITE` | Texte sur la qualité de la neige et l'enneigement | Non |
| `ENNEIGEMENT` | Altitude de la neige continue et épaisseur hors piste à trois altitudes, versants nord et sud | Non |
| `NEIGEFRAICHE` | Neige tombée en 24 h à 1 800 m, fourchette : 4 jours analysés, 2 jours prévus | Non |
| `METEO` | 4 échéances : temps, limite pluie-neige, isotherme 0 °C, vent à deux altitudes, commentaire | Non |
| `BSH` | Sept derniers jours : degré maximal, neige fraîche, enneigement, météo | Non |
| `SitAvalTyp` | Une ou deux situations avalancheuses, codées de 1 à 6 | Non : la correspondance des codes n'est pas publiée dans la notice (voir `sources-et-licences.md`) |

Déjà affichés : degrés et altitudes, évolution, avis, pentes les plus dangereuses, départs spontanés et déclenchements, stabilité, tendance.

## Sources qui complètent le bulletin

| Source | Apport | Clé | Coût | Mode |
|---|---|---|---|---|
| Contours des massifs, Météo-France | Trouver le massif d'un lieu | Non | Gratuit | Reprendre |
| Réseau nivo-météorologique, Météo-France | Hauteur de neige, neige fraîche et avalanches observées, 84 postes récents | Non | Gratuit | Reprendre |
| Stations automatiques, Météo-France (API « Package Observations ») | Hauteur de neige, vent et température heure par heure, dont les stations Nivôse et la Corse | Abonnement à ajouter | Gratuit | Reprendre, après essai |
| Archive des bulletins, Météo-France | Bulletins depuis mars 2016 | Non | Gratuit | Reprendre plus tard |
| EPA et CLPA, INRAE | Avalanches passées, emprises connues | Non | Gratuit | Relier, ou demander |
| ANENA | Accidents depuis 1980 | Non | Gratuit | Relier, ou demander |
| data-avalanche.org | Avalanches signalées | Non | Gratuit | Relier, ou demander |

Conditions lues, adresses et limites : section « Avalanche en France, sources vérifiées le 24/12/2026 » de `sources-et-licences.md`.

## Clés : marche à suivre

Le bulletin fonctionne déjà en ligne avec `METEOFRANCE_API_KEY` : rien à refaire. Une seule action est utile, et seulement si les stations automatiques sont choisies.

1. Ouvrir https://portail-api.meteofrance.fr/web/fr/api/DonneesPubliquesPaquetObservation et se connecter avec le compte déjà utilisé pour le bulletin.
2. Lire la licence sur cette page, puis cliquer sur « Souscrire à l'API gratuitement ».
3. À vérifier au premier essai : la clé actuelle peut suffire pour cette seconde API. Si elle est refusée, créer une clé pour cette API et la saisir sous le nom `METEOFRANCE_OBS_API_KEY`, dans `.env.local` sur l'ordinateur et dans Vercel (Settings, Environment Variables). Ce nom est une proposition : aucun code ne le lit encore.
4. Ne jamais coller la clé dans le chat ni dans le code.

## Proposition, par ordre d'utilité

1. **Bulletin complet** : neige fraîche, enneigement par altitude et versant, qualité de la neige, météo du bulletin, sept derniers jours. Aucune clé, aucune nouvelle source.
2. **Massif trouvé d'après le lieu**, partout en France, Pyrénées et Corse comprises dans la liste. Aucune clé.
3. **Mesures des postes proches** : hauteur de neige, neige fraîche et avalanches observées, avec date et altitude. Aucune clé. Relevés du matin, publiés le lendemain ; pas de poste récent dans 6 massifs, dont les deux de Corse.
4. **Stations automatiques heure par heure**, Corse comprise : un abonnement gratuit à cliquer.
5. **Avalanches passées** : liens vers EPA, CLPA, ANENA et data-avalanche ; une reprise demanderait leur accord écrit.

Au 26/12/2026, les propositions 1, 2 et 3 sont en ligne. La proposition 5, choisie par la personne le 26/12, est faite sur la branche `meteo/avalanches-passees`. La proposition 4 attend son choix.

Règle à tenir pour les postes : le fichier contient aussi le degré estimé par l'observateur (`aval_risque`). Il ne doit pas être affiché, il se confondrait avec le bulletin officiel. Une absence d'avalanche observée ne dit rien du danger.
