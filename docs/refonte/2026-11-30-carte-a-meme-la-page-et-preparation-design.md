# Carte à même la page et préparation de sortie (30/11/2026)

## Demande
Mot pour mot : « continu la prepa de sorties, et le plan integre le direct a la page je veux pas un plan encadré ».
Compris ainsi : « le plan » est la carte de `/fr/carte` (à confirmer par la personne, sans bloquer).

## Carte à même la page
- La carte occupe toute la fenêtre, y compris sous l'en-tête. Plus de colonne à côté ni de trait de séparation.
- L'en-tête et le panneau sont posés sur la carte avec un voile qui se fond dans elle (bureau : à gauche ; téléphone : en bas). Aucun bord, aucune ombre de bloc.
- Le cadrage (trace, massif) tient compte de ce que recouvrent le voile et l'en-tête : calcul pur `visiblePadding`.
- Les sources et l'échelle restent visibles (obligation de licence).

Approches écartées : carte en pleine largeur dans une page qui défile (la carte redevient un bloc, et la molette se partage entre page et carte) ; panneau flottant en carte arrondie (c'est un cadre de plus).

## Préparation de sortie, par lots utilisables
| Lot | Contenu | Dépendance |
|---|---|---|
| A | Carte à même la page | aucune |
| B | Horaire estimé, méthode affichée, vitesses et pauses réglables, heure de départ | trace avec altitude |
| C | Points de passage : repères du fichier et points ajoutés depuis le profil, étapes avec heure estimée | lot B |
| D | Variantes et plan B : seconde trace comparée, heure de demi-tour et repli notés par la personne | lots B et C |
| E | Sortie enregistrée sur l'appareil, sur demande seulement, et cotation déclarée | lots B à D |
| F | Recherche de lieux | source autorisée à vérifier |

Ordre : A, puis B, C, D, E. F ensuite.

## Règles
- Tout horaire est « estimé » ; jamais « sûr », « vérifié » ni feu vert. Heures arrondies à 5 minutes.
- Sans altitude, pas d'horaire. Altitude incomplète, coupures et lignes droites : signalées à côté du résultat.
- Cotation : saisie par la personne depuis sa source ; « non coté » ne vaut jamais « facile ». Aucun code couleur sans sa validation.
- Rien n'est envoyé à un serveur. Une trace n'est gardée sur l'appareil que si la personne le demande, et elle peut la supprimer.

## Ta sortie (lot ajouté le 30/11, après la recherche)
Activité, date, nombre de jours (1 à 30) et prénoms des participants, en tête de l'onglet, gardés avec la sortie enregistrée (les sorties plus anciennes s'ouvrent sans ces champs). L'activité reste stockée avec la cotation.
- Hors randonnée : l'horaire prévient que la règle ne vaut pas pour l'activité.
- Plus d'un jour (ou saisie hors bornes) : aucune heure de passage ni d'arrivée, faute de connaître les arrêts ; durées cumulées seulement.
- Date passée : signalée. Les participants ne changent pas l'horaire.

## Emporter la sortie (lot suivant, 30/11)
- GPX 1.1 : trace affichée (coupures et routes en lignes droites conservées), repères du fichier et points ajoutés. Ni horaire, ni plan B, ni variante, ni prénoms.
- Fiche : un fichier HTML autonome (sans script ni lien, politique de sécurité fermée), lisible sur téléphone et imprimable ; elle redit ce qui est calculé, estimé, saisi et non vérifié. Prénoms seulement sur case cochée.
- Partage par le menu de l'appareil quand le navigateur sait partager un fichier ; sinon téléchargement seul. Aucun lien en ligne.

## Tracé à la main (30/11, soir)
- Onglet « Trace » : appui sur la carte, ou bouton « Ajouter le centre de la carte » (croix) pour le clavier. 300 points au plus, noms facultatifs qui deviennent des points de passage.
- Annoncé avant, pendant et après : lignes droites, pas un chemin. Aucun cheminement calculé, aucune altitude tirée du modèle de terrain : donc ni profil ni horaire.
- Le résultat est une route GPX : exportable, enregistrable, reprise par « Reprendre ce tracé ». Terminer remplace la trace affichée et sa préparation.
- Hors de l'onglet « Trace », toucher la carte n'ajoute rien.

## Plan principal et plan B (30/11, soir)
La trace principale est le plan ; la variante est l'autre option. « En faire le plan principal » les échange : chacune garde ses points de passage, ses repères trop lointains et son point de demi-tour avec son heure ; la note du plan B reste, comme le nom de la sortie. Gardé avec la sortie enregistrée.

## Méthode d'horaire (lot B)
Règle courante de randonnée (DIN 33466) : temps à plat à 4 km/h ; temps vertical à 300 m/h en montée et 500 m/h en descente ; durée = le plus grand des deux + la moitié du plus petit, calculée pour la montée puis pour la descente, et additionnée (corrigé le 26/12/2026). Les trois vitesses sont réglables. Pauses ajoutées à part. Elle ne compte ni la technique, ni la neige, ni l'altitude, ni la taille du groupe.

## Cotations dans leur référentiel (30/11, soir)
- Chaque activité propose ses échelles publiées (`scales.ts`, registre dans `sources-et-licences.md`) ; jamais de note commune.
- La personne choisit le référentiel de sa source, puis recopie le degré. Écriture reconnue : degré expliqué. Sinon « à vérifier », la saisie reste telle quelle.
- Affiché avec le degré : éditeur, date du document, date de consultation, ce que l'échelle mesure, ses limites, lien. La fiche reprend les mêmes éléments, adresse en toutes lettres.
- Changer d'activité retire un référentiel qui ne vaut plus ; la saisie reste. Les sorties plus anciennes s'ouvrent sans référentiel.
- Code couleur **B**, validé le 30/11/2026 (« B, bleu ardoise ») : crans d'un seul bleu qui se renforce avec la place du degré dans son échelle, place écrite à côté (« 3 sur 7 »). « – » et « + » ne changent pas la place. Bord en tirets et aucun cran tant qu'aucun degré n'est reconnu. Même code pour la FFRandonnée (ses couleurs ne sont pas reprises). Onglet « Sortie », comparaison et fiche ; jamais sur la carte. Teintes dans les tokens (`grades`).

## Comparaison (§5, 30/11)
- Trois groupes séparés : difficulté publiée, terrain d'après les fichiers, horaire et demi-tour. Puis ce qui n'est vérifié pour aucune des deux : fermetures, passages signalés par un topo, abris, météo, avalanche et neige, eau.
- Chaque valeur porte son statut en toutes lettres : calculé, estimé, saisi par toi, non coté, à vérifier, information ancienne, donnée indisponible, avec la raison.
- Aucun score, aucun classement. Deux degrés ne se comparent que dans le même référentiel.
- Chaque trace a sa cotation (référentiel, degré, source, année) ; elle suit sa trace quand les plans s'échangent.
- « Information ancienne » : source de 5 ans ou plus (**seuil provisoire, à confirmer**).
- Pente la plus forte : le long de la trace, entre deux points distants d'au moins 100 m ; ce n'est pas la pente du terrain.
- « Fermeture documentée » : pas de statut tant qu'aucune source de fermetures n'est branchée.
- Corrigé au passage : sur plusieurs jours, la comparaison n'affiche plus d'heure d'arrivée.
