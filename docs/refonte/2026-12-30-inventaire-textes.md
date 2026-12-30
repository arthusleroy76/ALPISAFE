# Inventaire des textes épurés (lot E, 30/12/2026)

Écrans lus à 375 et 1280 px, et chaînes longues de `src/shared/i18n`. Refuges exclus. Ce tableau liste ce qui a changé ; tout ce qui n'y figure pas est gardé tel quel.

Gardés visibles par règle : alertes, limites d'une donnée, sources et dates, numéros de secours, erreurs, consignes d'étape, confidentialité, pages de texte (sécurité, sources, mentions) et pages de contenu indexées (`/fr/outils/*`, massifs, glaciers, marketplace).

## Raccourcis

| Écran | Avant | Après |
|---|---|---|
| Météo | La prévision d’un lieu ou d’un massif sur sept jours, sans ouvrir la carte. | Un lieu ou un massif, sur sept jours. |
| Avalanche | Le bulletin officiel qui couvre ton lieu, avec sa source et sa validité. | Le bulletin officiel de ton lieu. |
| Avalanche, sans lieu | Choisis un lieu ou un massif : la source du bulletin se choisit d’après lui. | Choisis un lieu ou un massif. |
| Cartes météo | Radar, satellite et prévisions sur la carte, une couche à la fois. | Radar, satellite et prévisions. |
| Prévision (page Météo, étape Météo) | Quand tu demandes la prévision, ces coordonnées partent chez Open-Meteo (Suisse), avec l’adresse de connexion comme toute requête web. Ni ta trace ni ta position ne sont jointes. | Au clic, ces coordonnées partent chez Open-Meteo (Suisse), avec ton adresse de connexion. Ni trace ni position jointes. |
| Vue en altitude | Heure par heure pour le jour choisi, un modèle à la fois : les valeurs de deux modèles ne sont jamais mêlées. Rien ne part avant ton clic. | Heure par heure, un modèle à la fois, jamais deux mêlés. Rien ne part avant ton clic. |
| Vue par étages | Trois altitudes côte à côte, avec le même modèle que la prévision ci-dessus. Rien ne part avant ton clic. | Trois altitudes, même modèle que ci-dessus. Rien ne part avant ton clic. |
| 14 derniers jours | Ce que le modèle a calculé pour les 14 derniers jours, aujourd’hui compris jusqu’à l’heure en cours, aux altitudes de ta trace. | 14 derniers jours calculés par le modèle, jusqu’à l’heure en cours, aux altitudes de ta trace. |
| Neige | Deux sources séparées : un calcul de modèle et des mesures sur le terrain. Elles ne sont ni moyennées ni comparées, et chaque valeur dit ce qu’elle est. | Calcul de modèle et mesures de terrain, à part : ni moyennés ni comparés. |
| Autres sites | Des sites que des pratiquants consultent. AlpiSafe ne les note pas : chacun a ses conditions, ses dates et ses limites. Chaque lien s’ouvre dans un nouvel onglet. | AlpiSafe ne les note pas : chacun a ses conditions, ses dates et ses limites. Ils s’ouvrent dans un nouvel onglet. |
| Relire, synthèse | Ce qu’AlpiSafe sait déjà de ta sortie, au même endroit, chaque ligne avec sa source et sa date. Rien ici ne dit si la sortie est raisonnable : à toi de croiser et de décider. | Chaque ligne avec sa source et sa date. Rien ici ne dit si la sortie est raisonnable : à toi de décider. |
| Comparateur | Les colonnes suivent l’ordre dans lequel tu as coché. Aucune n’est classée ni notée : … | Aucune colonne n’est classée ni notée : … |
| Report | Chaque choix enregistre ta préparation sur cet appareil : tu pourras la reprendre quand tu veux. | Chaque choix est enregistré sur cet appareil. |
| Étapes par jour | Choisis où tu dors : AlpiSafe coupe la trace à ces points de passage et calcule chaque journée d’après tes vitesses. Ajoute d’abord les points de passage dans « Points de passage ». | Choisis où tu dors parmi tes points de passage, à ajouter d’abord dans « Points de passage ». |
| Glaciers suisses, avant la carte | La carte et ses contours arrivent avec la page : les contours seuls pèsent environ 2,6 Mo avant compression. Le nom d’un glacier dans le tableau la cadre sur lui. | Contours : environ 2,6 Mo à charger. Un nom du tableau cadre la carte sur son glacier. |

## Libellé court à l'écran, détail dans la bulle ⓘ

| Écran | À l'écran | Dans la bulle |
|---|---|---|
| Webcams | Ce qui part au clic, adresse de connexion vue par Windy | Couverture Alpes et Pyrénées, chargement des images |
| Cartes météo | Image au choix seulement, fond OpenFreeMap dès l’arrivée | Liste des fournisseurs, zone et heure demandées |
| Débits | Mesures passées, pas une prévision | Pays couverts, débit seul en Suisse, vigilance crues |
| Débits, envoi | Point arrondi à 1 km, vers AlpiSafe puis les services | Ce que chaque service reçoit |
| Trace et bulletins | Ce qui est repéré ; la trace ne part pas | Quels bulletins sont demandés |
| Heure par heure | Choisis une heure. | Ce que l’heure choisie montre |
| Proche à prévenir | Gardé sur l’appareil ; prénom et téléphone ne sortent qu’à l’impression | Détail du message partagé et de l’envoi du programme |

## Supprimé

| Écran | Texte |
|---|---|
| Retours, sans lieu | Les liens vers les récits s’adaptent au lieu choisi. |

## Liens et contours

- Action posée seule (« Mes préparations », « Choisir un lieu », « Modifier » de la relecture, « Joindre un tracé », liste « à voir » du carnet) : fond léger, plus de soulignement.
- Titre d'une préparation dans « Mes préparations » : un chevron.
- Cotation (`.grade`) et étiquette du lieu sur la carte : fond rempli, plus de contour.

## Laissé tel quel, à trancher

- Lieu et date, à qui partent le rectangle et le texte tapé : long, mais chaque destinataire reste lisible avant le geste (envoi direct vers geo.admin.ch compris).
- Secours, débits (limites), vigilances, zones protégées, parkings, routes : longs mais ce sont des limites ou des consignes.
- Sac (poids, matériel gardé) : hors du lot.
- Les filets de séparation (lignes entre sections, bord des menus et de la barre météo) ne cernent pas un texte : non touchés.
