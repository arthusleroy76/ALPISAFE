# Nouvelles pistes tirées du questionnaire (recherche du 28/12/2026)

**Statut au 29/12/2026** : les lots 35 à 44 (vague 5) sont en ligne, PR #165 à #174 ; leur état et leurs points ouverts sont dans `suivi-questionnaire.md`. Les lots 45 et suivants restent des propositions, à valider par la personne. Le texte ci-dessous est celui de la recherche du 28/12, avant tout code.

## Méthode

Le questionnaire (53 réponses, `analyse-questionnaire-2026-12.md`) a déjà donné les lots 1 à 34 (`suivi-questionnaire.md`). Le 28/12/2026, cinq recherches sont reparties des questions elles-mêmes, une par bloc : conditions et neige, météo et alertes, itinéraires et refuges, groupe et confiance, activités et massifs. Chacune a lu le code pour savoir ce que le site fait vraiment, puis les licences des sources avant de proposer.

Elles ont rendu 72 fiches. Ce document les regroupe en 29 lots et une liste « plus tard ». Les fiches complètes (adresses lues, citations de licence, essais, pistes écartées) sont gardées hors du dépôt, comme la recherche de sources du matin.

Trois niveaux de preuve, à ne pas mélanger :

- **Contrôlé** : constat refait par la session principale le 28/12/2026, dans le code ou auprès de la source.
- **Lu** : page ouverte ou appel fait par la recherche le 28/12/2026, pas refait ensuite.
- **À vérifier** : dit dans la fiche, sans preuve directe.

Les règles du projet valent pour chaque lot : gratuit, aucun compte créé, aucun verdict de sécurité, source et date sur chaque donnée, licence notée dans `sources-et-licences.md` avant tout branchement, avis de l'expert montagne avant un texte ou un seuil de montagne.

## Ce que la recherche a trouvé de faux ou d'inutilisé dans le site

| Constat | Où | Preuve |
|---|---|---|
| L'horaire applique la règle de marche à toutes les activités. Une descente à ski est comptée à 500 m/h, comme à pied | `preparation-sorties/logique/sortie/schedule.ts`, `DEFAULT_PACE` | Contrôlé |
| Hors des massifs à bulletin (Vosges, Jura, Massif central), l'écran renvoie vers « le bulletin du service officiel de la région », qui n'existe pas | `fr-avalanche.ts`, `uncoveredHelp` | Contrôlé |
| L'alerte locale se déclenche dès que la date de publication d'un bulletin change, donc chaque jour pour le SLF et l'Euregio, même sans changement | `alertes/logique/changes.ts`, ligne 70 | Contrôlé |
| La recherche « Escalade » ne garde que les voies de plusieurs longueurs, sans le dire. Aucune falaise n'apparaît sur le site | `itineraires/logique/c2c.ts`, `wanted` | Contrôlé |
| Le repère de gel est calculé sur 7 jours, à l'altitude du départ, pas à celle de la cascade | `debits-et-glace/logique/ice.ts` | Contrôlé |
| Les commentaires de refuges.info sont affichés sans date, le code croyant que le service n'en garde pas. Il en publie par une autre adresse | `refuges/logique/refuges.ts`, ligne 29 | Contrôlé (trois commentaires datés reçus) |
| Le vent en altitude s'arrête à 700 hPa, vers 3 000 m. Au Mont-Blanc le 28/12 à midi : 47 km/h à ce niveau, 68 km/h vers 4 300 m | `meteo/logique/aloft.ts` | Contrôlé |
| L'écart entre scénarios ne porte que sur les rafales et les précipitations d'un seul modèle : ni neige fraîche, ni isotherme | `meteo/logique/ensemble.ts` | Contrôlé |
| La limite d'enneigement nord et sud du bulletin français est lue, mais jamais comparée à la trace. La synthèse n'a pas de rubrique neige | `avalanches/logique/bra-details.ts`, ligne 70 | Contrôlé |
| Le site ne regarde jamais en arrière, sauf pour le gel : ni neige tombée, ni vent, ni redoux des jours passés | `past_days` : un seul usage dans `src` | Contrôlé |
| Aucune heure de lever ni de coucher du soleil dans la préparation | recherche dans `src` | Contrôlé |
| Le relais suisse télécharge trois jours de mesures de neige et n'en garde que la dernière valeur | `meteo/donnees/snow-server.ts` | Lu |
| Le fichier des postes français porte chaque jour le type de neige en surface, jamais affiché | colonne `grain_predom` | Lu |
| Environ 160 refuges sur 4 303 ont un lien de réservation en ligne, presque tous en Suisse | `public/data/refuges/` | Contrôlé (163 champs `siteReservation`) |

## Vague 5 : lots proposés en premier

Chiffres entre parenthèses : part des 53 répondants, sauf mention contraire.

| Lot | Ce que la personne voit | Question servie | Données | Taille | Dépend de la personne | Avis montagne |
|---|---|---|---|---|---|---|
| 35 | **Corrections.** Texte juste hors des massifs à bulletin ; « seules les voies de plusieurs longueurs sont cherchées » ; altitude du repère de gel dite ; alerte de bulletin seulement si un degré, un problème, une orientation ou une altitude change | Fiabilité, premier frein des indécis (12 sur 27) | Aucune | Petit | Non | Texte Vosges et Jura |
| 36 | **Horaire par activité, en fourchette, avec le jour et la nuit.** À ski, descente comptée au tiers de la montée ; « entre X et Y » ; montée, descente et pauses séparées ; lever, coucher et écart avec l'arrivée estimée | Horaires et dénivelé (89 %) ; 79 % de skieurs ; « estimer l'horaire en été » | Règles publiées du Club alpin allemand et de swisstopo (lu) ; calcul astronomique sur l'appareil | Petit à moyen | Non | Oui : valeurs, règle du tiers, mots de la fourchette |
| 37 | **Ce qui s'est passé là-haut.** Les 14 derniers jours aux altitudes de la trace : neige tombée, vent pendant la chute, redoux, nuits sous 0 °C, d'après le modèle. Aucune phrase sur la qualité | Difficulté à estimer les conditions (53 %) ; neige (74 %) | Open-Meteo, déjà branché (contrôlé : 34 cm du 18 au 22/12 au-dessus de la Lauzière) | Petit à moyen | Non | Oui : « dégel », « regel », vent et chute |
| 38 | **Neige dans la synthèse.** « Ton départ est à 1 150 m ; neige en continu à partir de 1 100 m au nord, 1 200 m au sud, bulletin du 26/12 ». Sous chaque station, 3 à 7 jours de mesures au lieu d'une valeur | Neige (74 %) ; « par versant et altitude » (10 réponses sur 32) | Bulletin français et stations, déjà branchés | Petit | Non | Oui : sens exact de la limite, phrase sans annoncer un portage |
| 39 | **Passages datés aux cabanes.** Date sur chaque commentaire ; « derniers passages écrits à moins de 5 km » ou « aucun passage écrit depuis le… » ; téléphone du refuge gardé quand rien n'est écrit | Récits récents (70 %) ; état de l'itinéraire (60 %) ; premier manque cité (14 sur 32) | refuges.info, CC BY-SA 2.0, sans clé (contrôlé) ; catalogue des refuges | Petit à moyen | Non | Rayon, délai « ancien », formule sur le gardien |
| 40 | **Vigilances officielles.** Pour le département ou la zone : phénomène, niveau, début, fin, texte du service, heure d'émission, lien. Avalanches comprises en France | Alertes avalanche et météo (70 %) | MeteoAlarm, conditions équivalentes à CC BY 4.0 avec mentions imposées (lu ; flux français contrôlé, sans clé). Remplace l'abonnement Météo-France en attente | Moyen, relais du serveur | Non | Place face au bulletin d'avalanche |
| 41 | **Vent au niveau du sommet, et fourchette de neige fraîche.** Les deux niveaux qui encadrent le point haut ; « neige prévue : de X à Y cm selon les scénarios » | Fiabilité de la météo en altitude (43 %) ; « neige annoncée entre 30 et 40 cm sans prévision fiable » | Open-Meteo, déjà branché (vent contrôlé) | Petit | Voir « Décisions » : la fourchette sort de la formule payante de base | Mots « atmosphère libre », cumul |
| 42 | **Réserver un refuge : le bon lien par pays.** Outil des clubs alpins qui montre les places de plusieurs refuges à une date ; page de réservation du refuge en France ; Pyrénées | Disponibilité des refuges (53 % et 47 %) ; réserver (17 %) | Liens seulement (lu). Lire les places serait un contournement : écarté | Petit | Non | Non |
| 43 | **Contrôler un tracé importé.** Dénivelé du fichier face à celui du relief, écarts et sauts signalés, choix de l'altitude à garder | « Tracés GPS approximatifs » ; horaires et dénivelé (89 %) | Relief déjà branché ; en France, altimétrie de l'IGN sans clé (lu, essai fait) | Moyen | Non | Seuil d'écart |
| 44 | **Donner sa préparation.** Une sortie en un fichier, reprise en un geste par le co-encadrant ; la sortie dans l'agenda, avec un rappel pour relire le bulletin | Encadrants (72 %) ; club (72 %) ; alertes (70 %) | Aucune | Petit | Non | Phrase d'avertissement, heure du rappel |
| 45 | **Confiance.** Page « Comment c'est fait » (qui, quels calculs, quelles limites), journal des corrections, « Signaler une erreur » sous chaque bloc | Informations peu fiables (34 %) ; rejet des applications « générées par IA » | Aucune | Petit à moyen | Oui : ce qui est dit de l'éditeur et des outils d'IA, adresse de contact | Partie « calculs » |
| 46 | **Essai guidé.** Page de missions par profil pour les volontaires ; le testeur envoie lui-même son retour | 26 personnes veulent tester, 24 adresses données | Aucune | Petit à moyen | Oui : ouvrir l'accès au site, écrire et envoyer l'invitation | Non |

## Vague 6 : ensuite

| Lot | Ce que la personne voit | Question servie | Données | Taille | À noter |
|---|---|---|---|---|---|
| 47 | **Sites d'escalade** : orientation, hauteur, cotations, approche, période d'accès, date de modification | Escalade (53 %) ; quatre réponses libres sur l'accès | camptocamp, déjà branché, CC BY-SA (lu) | Petit | Un site sans texte n'est pas un site autorisé |
| 48 | **Orage** : heures prévues par chaque modèle en face des heures de passage ; éclairs vus du satellite sur deux heures | Fiabilité de la météo (43 %) ; « prévisibilité des orages » | Open-Meteo (lu) ; EUMETView (lu, politique de données à relire) | Moyen | Jamais « pas d'orage avant 15 h » |
| 49 | **Photo satellite à 30 m**, un jour à la fois ; puis « neige vue à partir de … m sur ta trace » | État réel (14 sur 32) ; neige par versant | NASA GIBS, déjà branché (lu) ; Sentinel-2 sans compte (lu, lecture prouvée) | Petit, puis gros | Nuage et neige se ressemblent ; ombre en hiver |
| 50 | **Tes massifs dans « Aller à »** : Belledonne, Chartreuse, Bauges, Pyrénées, Calanques | Massifs cités par les répondants | Contours déjà dans le dépôt | Petit | Marge de poids de `/fr/preparer` |
| 51 | **Le terrain du tracé en chiffres** : part au-dessus de 30°, 35°, 40°, par orientation ; passages cotés, câbles et échelles déclarés dans OpenStreetMap | « Carte des zones à risque » (4, « indispensable ») ; difficulté des passages | Relief et OpenStreetMap, déjà branchés | Moyen à gros | Avis de l'expert avant de coder : un tableau peut se lire comme un verdict |
| 52 | **Chercher par critères à la source**, résultats en points sur la carte | Itinéraires adaptés à mon niveau (43 %) | camptocamp (paramètres lus dans son code, aucun essai) | Moyen | Quota et réponse de camptocamp |
| 53 | **Ton allure**, mesurée sur tes traces enregistrées | Horaires (89 %) ; 74 % sortent plus de 15 fois par an | Aucune | Petit à moyen | Après le lot 36 |
| 54 | **Raid** : un refuge de rechange par nuit, liste « à réserver » | « Un refuge complet oblige à tout reprendre » | Catalogue des refuges | Moyen à gros | Après le lot 42 |
| 55 | **Le groupe** : qui porte quoi, rendez-vous, voitures ; « mes habitudes » ; fiche d'urgence | Encadrants (72 %) ; checklist (25 %) | Aucune | Moyen | Fiche d'urgence : chaque mot relu, et accord de la personne (règle 6 de `safety-policy.md`) |
| 56 | **Bulletin** : tout le bulletin suisse, degré jour par jour, « lire ce bulletin », seuils d'alerte réglables | Bulletin lu par 87 % ; « interprétation du BERA » | Données déjà reçues (lu) | Petit à moyen | Chaque phrase d'aide relue par l'expert |
| 57 | **Temps de route** jusqu'au parking, et guidage | Accès et parking (72 %) | IGN, sans clé (lu, essai fait) ; France seulement | Petit à moyen | Sans trafic ni neige |
| 58 | **Glace** : froid sur 30 jours à l'altitude de la cascade, dernier redoux | Cascade de glace (28 %) | Open-Meteo, déjà branché | Petit | Jamais « formée » ; aucun seuil |
| 59 | **Fraîcheur** : ce qu'on sait, trié par âge ; heure de la prochaine mise à jour ; webcams sur 30 jours | Informations peu à jour (26 %) ; information tardive (77 %) | Dates déjà présentes ; Windy (à vérifier avec la clé) | Moyen | Prend sa valeur après les lots 38, 39 et 49 |
| 60 | **Mes envies face aux prochains jours** : valeurs par jour, sans couleur ni tri | Plan B de dernière minute ; une réponse | Open-Meteo | Moyen | La couleur demandée serait un verdict : écartée |
| 61 | **Après la sortie** : liens pour raconter là où les autres lisent | Premier manque cité (14 sur 32) | Liens seulement | Petit | Remplace en partie le lot 16, sans compte |
| 62 | **Prévu la veille, mesuré ensuite**, côte à côte | Informations peu fiables (34 %) | Open-Meteo et stations (lu) | Moyen | Hors de la formule payante de base |
| 63 | **Surface de la neige** relevée chaque matin par les postes français | « Qualité, skiabilité » (10 sur 32) | Fichier déjà lu par le site | Petit | Avis de l'expert d'abord : risque d'en déduire une stabilité |

## Plus tard

Via ferrata : ouverture déclarée (26 % de pratiquants, 5 % des tronçons renseignés). Pluie des jours passés au secteur. Alpages à chiens de protection en Suisse. Liens de saison : accès aux massifs l'été, chasse. Points d'eau le long de la trace. Bulletin et météo de Norvège (un répondant). Bulletins du versant sud des Pyrénées (clé AEMET). Prévision au quart d'heure. Même jour dans les massifs voisins. Isobares. Bulletin de montagne du Haut-Adige. Le 0 °C mesuré entre deux stations. Annonce de sortie à coller. Réponses des participants. Position en direct par les outils du téléphone. Repères des fédérations. Sentiers d'hiver balisés en Suisse. Jours d'affluence probable. Envoi de la trace vers une montre. Comparaison avec une course déjà faite. Suivi d'une sortie étendu à la neige.

## Décisions qui appartiennent à la personne

1. **Rester sans abonnement ni publicité.** Les conditions d'Open-Meteo rangent dans l'usage gratuit les sites « that do not have subscriptions or advertising », dons permis, sous 10 000 appels par jour (contrôlé le 28/12/2026). Tant que c'est le cas, l'offre payante prévue avant l'ouverture n'est pas exigée par ce texte. Une offre « Plus » ferait sortir de ce cadre. À relire sur la page avant de s'y fier.
2. **Dons** : ouvrir ou non un moyen de soutien. Position de Vercel sur les dons en offre gratuite : non trouvée.
3. **Page « Comment c'est fait »** : ce qui est dit de l'éditeur et des outils d'IA, l'adresse de contact, qui répond. Le dépôt est public et ses commits nomment déjà ces outils.
4. **Essai** : ouvrir l'accès au site et inviter les 24 volontaires.
5. **Licence du dépôt** : aucun fichier de licence. Public ne veut pas dire libre.
6. **Demandes** : clé AEMET ; question au SLF sur le lien vers sa carte du terrain avalancheux (lettre 2.8) ; numéros de refuges auprès des clubs alpins (lettre 2.9) ; accord de Pasto kezako pour la carte des troupeaux.

## Écarté, et pourquoi

- **Couche suisse du terrain avalancheux dans la carte** : son service interdit par écrit l'intégration dans une application de préparation et toute évaluation automatique d'un itinéraire. Un lien reste possible.
- **Carte du terrain avalancheux calculée par AlpiSafe** : les auteurs de la méthode déconseillent de reprendre leurs réglages sans calage local, et une classe de terrain se lirait comme un verdict.
- **Places libres lues dans le système de réservation des clubs alpins** : protégé contre les robots. Ce serait un contournement.
- **Note de risque, couleur calculée, « poudreuse probable », temps de séchage, indice de regel** : verdicts déguisés. Les lots montrent des faits datés, sans couleur de danger.
- **Notification poussée sans compte** : il faut un serveur d'envoi. L'agenda fait le rappel sans rien.
- **Reprise de la carte des troupeaux en France, du niveau d'accès aux massifs, des falaises d'Oblyk** : reproduction interdite, licence absente ou non commerciale.
- **Coefficient d'allure selon la taille du groupe, seuil de degrés-jours pour la glace** : aucune source. Ce seraient des chiffres inventés.

## Ce qui n'a pas été vérifié

- Aucun écran, aucun téléphone : rien n'est codé.
- Plusieurs documents en PDF n'ont pas pu être lus (règles d'encadrement de la FFME, guide du SLF, compteurs des Écrins).
- L'adresse JSON de MeteoAlarm n'est pas listée sur sa page des flux ; le flux Atom l'est.
- La politique de données d'EUMETSAT pour les éclairs et celle de la NASA n'ont pas pu être relues.
- Les filtres de recherche de camptocamp sont lus dans son code, sans appel d'essai.
- L'ordre dans lequel chaque activité cherche ses informations est un avis d'expert, pas une mesure du questionnaire.
- L'enquête date de décembre : les besoins d'été (orage, névés, eau, troupeaux) y sont sous-représentés.
