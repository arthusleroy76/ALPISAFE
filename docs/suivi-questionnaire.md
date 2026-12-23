# Suivi : du questionnaire aux fonctionnalités

Mis à jour le **23/12/2026**. Analyse de départ : `analyse-questionnaire-2026-12.md` (51 réponses).

Ordre : du besoin le plus demandé au moins demandé (pourcentage des 51 répondants). États : **À faire** · **En cours** · **Prêt** (codé, vérifié, commité sur sa branche, attend ton accord pour pousser) · **En ligne** (fusionné dans `main`) · **Bloqué** (dit par quoi).

## Fonctionnalités

| # | Fonctionnalité | Besoin (demande) | Prio | Agent | Branche | État | Dépend de / bloqué par |
|---|---|---|---|---|---|---|---|
| 1 | Synthèse de la sortie : météo, BERA rapporté au tracé, neige, refuges, webcams, liens vers les récits, « à vérifier par toi », chaque ligne sourcée et datée | Météo et conditions centralisées (84 %) | P0 | `sortie` | `sortie/synthese-de-la-sortie` | En ligne | PR #9 fusionnée le 22/12 ; commits 6f4980d et 5ba654b ; relu, 2 bloquants corrigés ; 985 tests unitaires et 57 parcours e2e verts ; à pousser avec ton accord ; calcul des versants encore sur le fil principal |
| 2 | Météo par étages d'altitude (vallée, mi-parcours, point haut), isotherme, écarts entre modèles | Météo et conditions centralisées (84 %), fiabilité de la météo en altitude (43 %) | P0 | `meteo` | `meteo/etages-d-altitude` | En ligne | PR #7 fusionnée le 22/12 (aperçu Vercel prêt) ; commit 32ee392, main fusionnée dedans, textes déplacés dans `src/i18n/fr-altitude.ts`, plafond de poids laissé à 300 Ko ; 980 tests unitaires et 39 parcours e2e verts ; pas de limite pluie-neige (le modèle n'en donne pas) |
| 3 | Neige : hauteurs mesurées (stations SLF) et neige modélisée, jamais mélangées | Conditions de neige (75 %) | P0 | `meteo` | `meteo/hauteur-de-neige` | En ligne | PR #11 fusionnée le 22/12, empilée sur #7 (à fusionner après) ; commits 57622d9 et 472f2d3, lot 2 fusionné dedans ; relu, corrections faites (liens de licence, page sources, seuils dits, relais robuste) ; 1013 tests unitaires et 83 parcours e2e verts ; empilé sur le lot 2 ; mesures Suisse seulement (SLF, CC BY 4.0), aucune mesure en France faute de source vérifiée ; à faire par toi : t'inscrire à data@slf.ch avant ouverture publique |
| 4 | Alertes sur une sortie enregistrée (nouveau bulletin, forte variation de prévision) | Alertes avalanche et météo (71 %) | P1 | `meteo` (version locale) | — | En ligne (version locale, PR #28 fusionnée le 22/12 : suivi sur l'appareil, changements montrés à l'ouverture du site ; bandeau d'une ligne et lien vers la sortie, PR #33) | E-mail retenu comme canal final : attend l'ouverture des comptes (Supabase Pro, envoi d'e-mails, CAPTCHA) ; bulletin Météo-France suivi depuis la PR #51 (massif choisi, à essayer avec la vraie clé) |
| 5 | Application installable et hors ligne : sortie, fiche, synthèse et trace sans réseau, avec la date des données | Mode hors ligne (55 %) | P0 | `implementer` | `sortie/hors-ligne` | En ligne | PR #12 fusionnée le 22/12 ; commits cb0b36c et correctifs : site installable, page /fr/hors-ligne avec les sorties gardées ; relu, corrigé (version par déploiement, coupe-circuit NEXT_PUBLIC_SW=off) ; 974 tests unitaires et 63 parcours e2e verts ; Cartes hors ligne : licences des tuiles à vérifier (plus tard) |
| 6 | Liens directs et datés vers les retours récents du secteur ; « aucun retour connu » écrit | Récits récents (71 %), état de l'itinéraire (63 %) | P0 | `itineraires-refuges` | `itineraires/filtres-et-retours` | En ligne | PR #10 fusionnée le 22/12 ; commits bdaa966 et 484a5b3 : bloc « Retours récents » avec lien vers les sorties camptocamp et vers la page des sorties Skitour (vérifié le 21/12 : lien permis, reprise non) ; aucune date affichée tant que camptocamp n'a pas répondu à la lettre (envoi par toi) ; conditions de l'API camptocamp suivies depuis la PR #61 (23/12 : contributeurs nommés, licence, « Voir ou corriger sur camptocamp ») ; liens vers une trentaine de sites cités dans « Ailleurs pour ta sortie », PR #62 (23/12), filtrés par massif (Vosges, Jura, Massif central, Pyrénées) depuis la branche `sortie/ailleurs-massifs` |
| 7 | Refuges : lien vers la réservation, disponibilité seulement si une source la publie | Disponibilité des refuges (47 %) | P1 | `itineraires-refuges` | `itineraires/ouverture-refuges` | En ligne | PR #15 fusionnée le 22/12 : période d'ouverture déclarée dans OpenStreetMap, avec sa date et un lien, et lien vers le site ou la réservation ; aucune disponibilité jour par jour (aucune source ouverte : DATAtourisme demande une clé, le site de réservation FFCAM interdit les robots) ; jamais testé contre le vrai service Overpass |
| 8 | Filtres d'itinéraires : activité, cotation avec son échelle, dénivelé, altitude, distance | Itinéraires adaptés au niveau (45 %) | P0 | `itineraires-refuges` | `itineraires/filtres-et-retours` | En ligne | PR #10 fusionnée le 22/12 ; filtres activité, cotation dans son échelle, D+, altitude max ; itinéraires sans la valeur comptés à part ; pas de filtre de longueur (sources muettes) ; 972 tests unitaires et 49 parcours e2e verts |
| 9 | Accès et parking : parkings OpenStreetMap, temps d'accès, fermetures si source ouverte | Accès / parking (71 %) | P1 | `carte-trace` | `carte/parkings` | En ligne | Parkings OpenStreetMap à la demande, PR #24 ; horaires et conditions déclarés, restrictions saisonnières déclarées sur les routes proches et temps à pied minimal jusqu'au départ, PR #50 fusionnée le 22/12 (OpenStreetMap seul) ; fermetures officielles en temps réel : aucune source vérifiée |
| 10 | Comparateur de 2 à 4 itinéraires, sans classement | Besoin caché (choisir le bon itinéraire) | P1 | `sortie` | `sortie/comparateur` | En ligne | PR #32 fusionnée le 22/12 : 2 à 4 itinéraires cochés, côte à côte, sans classement, météo au point haut à la demande |
| 11 | Lien de lecture de la sortie pour le groupe, contact d'urgence et numéros du pays | Encadrants (73 %), partage (22 %) | P1 | `partage-comptes` | — | À faire | Comptes ouverts en ligne |
| 12 | Pentes et orientations croisées avec le BERA | Zones à risque (réponses libres) | P1 | `carte-trace` | `carte/pentes-et-bulletin` | En ligne | PR #34 fusionnée le 22/12 : portions de la trace (pente ≥ 25°) dont l'orientation et l'altitude sont citées par le bulletin SLF ou Euregio, halo neutre, sans verdict ; bulletin Météo-France croisé depuis la PR #51 (22/12), massif choisi par toi, à essayer avec la vraie clé |
| 13 | Checklist par activité et saison (existe, à affiner) | Checklist (25 %) | P1 | `sortie` | `sortie/checklist-activite-saison` | En ligne | PR #35 fusionnée le 22/12 : rappel commun + activité + saison, modifiable, cases gardées sur l'appareil ; raquettes et cascade de glace ajoutées au rappel, PR #52 (22/12) ; lignes à relire par toi |
| 14 | Partage en direct (existe, éteint en ligne) | Partage avec un proche (22 %) | P1 | `partage-comptes` | — | Bloqué | Comptes ouverts en ligne ; essai sur vrais appareils |
| 15 | Tableau de bord et carnet de courses | Besoin caché, réponses libres | P2 | `design` + `partage-comptes` | — | À faire | Comptes |
| 16 | Retours datés AlpiSafe, modérés, séparés des données officielles | État réel de l'itinéraire | P2 | `communaute` | — | À faire | Comptes, modération |
| 17 | Recherche de partenaires | Partenaires (16 %) | P2 | `communaute` | — | À faire | Comptes, modération |
| 18 | Restrictions d'accès (sites d'escalade, faune, chasse) | Réponses libres (5) | P2 | `carte-trace` | `carte/zones-protegees` | En ligne | PR #42 fusionnée le 22/12 : « Zones protégées » à la demande (réserves et cœurs de parcs en France, zones de tranquillité en Suisse hors VD, NW, OW, SG) ; Biodiv'Sports en lien (lettre 9), escalade et chasse non couvertes |
| 19 | Espace club | Réponses libres, 73 % d'encadrants | P2 | `partage-comptes` | — | À faire | Comptes, rôles |
| 20 | Conditions hors neige (débit, glace) | Réponses libres | P2 | `meteo` | `meteo/conditions-hors-neige` | En ligne | PR #46 fusionnée le 22/12 : page /fr/outils/debits-et-glace, débits et hauteurs Hub'Eau (France, 3 stations dans 15 km), repère de gel calculé d'après le modèle, jamais l'état de la glace ; Suisse en lien (compte OFEV à demander, 1.8 de demandes-en-attente) ; Autriche et Italie non couvertes ; à brancher dans la synthèse par la refonte de la carte |
| 21 | Parcours guidé « Préparer une sortie » : six pages, une question par page, relecture sans réseau | Interface claire et simple, données centralisées, temps gagné (hypothèse : l'ordre des étapes n'a pas été testé) | P0 | `sortie` + `design` | `claude/parcours-preparation-guide-7cd527` | En ligne | PR #65 fusionnée le 23/12 ; un bloc par page, palette en nuances de gris et pictogrammes d'évaluation prêts sur `design/parcours-blocs-et-pictos`, à montrer puis pousser avec ton accord ; conception `superpowers/specs/2026-12-23-parcours-guide-design.md` ; essai sur de vrais téléphones à faire |

## Livrables de la mission

| # | Livrable | État |
|---|---|---|
| 1 | Rapport d'analyse du questionnaire | Fait (`analyse-questionnaire-2026-12.md`) |
| 2 | Synthèse des besoins | Fait (même document, section 2) |
| 3 | Personas | Fait (section 3) |
| 4 | Matrice besoins / fonctionnalités | Fait (section 7) |
| 5 | Architecture fonctionnelle (pages, menus, parcours) | Fait le 22/12 (`architecture-fonctionnelle.md`) |
| 6 | Cahier des charges technique | Fait le 22/12 (`cahier-des-charges-technique.md`) ; tarifs Vercel Pro et Open-Meteo à lire |
| 7 | Maquettes ordinateur et mobile | Fait le 22/12 (`maquettes/`, 6 écrans ; alertes et espace club marqués « prévu ») |
| 8 | Feuille de route P0 à P3 avec calendrier | Fait le 22/12 (`feuille-de-route-calendrier.md`, dès janvier 2027, dates sous réserve de tes décisions) |
| 9 | Modèle économique chiffré | Fait le 22/12 (`modele-economique-chiffre.md`, 3 scénarios) ; seuil complet impossible tant que plusieurs tarifs ne sont pas lus |
| 10 | Développement | En cours (lots 1, 2, 3, 5, 6, 7 et 8 en ligne le 22/12 : PR #7, #9, #10, #11, #12, #15 ; correctifs #14 poids des pages et #19 poignée du panneau, dont l'appui « Réduire » ignoré sur Android après un glissé vif ; sites cités vérifiés le 22/12 (24 sites, notés dans `sources-et-licences.md` : seules les données ouvertes de MétéoSuisse et de swisstopo se reprennent, le reste se relie) ; reste : lot 4) |
| 11 | Plan de tests par profil | Fait le 22/12 (`plan-de-tests-par-profil.md`, protocole bêta sans donnée personnelle) |
| 12 | Tableau de suivi | Fait (ce document, tenu à jour à chaque lot) |
| — | Skill « vérifier une source » | Faite (`.claude/skills/verifier-une-source/SKILL.md`) |

## Ce qui dépend de toi

| Action | Débloque | État |
|---|---|---|
| Donner ton accord pour pousser chaque branche et fusionner chaque PR | Mise en ligne de chaque lot | À chaque lot ; lots 1, 2, 3, 5, 6 et 8 fusionnés le 22/12 |
| Régler la facturation GitHub | La CI | Contourné le 22/12 : dépôt passé en public, à ta demande (minutes de CI gratuites) |
| Créer la clé Météo-France et la saisir dans `.env.local` et Vercel | Bulletin d'avalanche France | Fait pour le site en ligne (Vercel Production, 9/12) ; absente des aperçus Vercel, où le bulletin français n'est pas proposé |
| Envoyer la lettre à camptocamp (`demandes-autorisation.md`, section 3) | Dates des retours (lot 6) | En attente |
| Décider pour camptocamp : adhésion d'une structure, lettre au titre d'un projet bénévole, ou `NEXT_PUBLIC_C2C_URL=off` avant l'ouverture (`demandes-en-attente.md`, section 5) | Usage régulier de l'API camptocamp | En attente depuis le 23/12 |
| Recontacter les 26 volontaires de la bêta | Tests utilisateurs | En attente |
| Décider l'ouverture des comptes (Supabase Pro, e-mails, CAPTCHA) | Alertes, partage, lien de groupe (lots 4, 11, 14) | En attente |
| Offres payantes Open-Meteo et Vercel Pro avant ouverture publique | Usage commercial | En attente |
| Donner l'adresse du site « Randomarche » cité dans le questionnaire | Sa vérification | Aucun site de ce nom trouvé le 22/12 |
| Obtenir une clé d'API ou un accord écrit de reprise pour chaque site cité dans le questionnaire (les reprendre ou les relier, selon ce que permet leur licence) | Centraliser toutes les infos des sites cités, au-delà du simple lien | En attente. Reprenables sans accord (licence lue) : données ouvertes de MétéoSuisse, swisstopo, zones de tranquillité suisses, réserves et parcs (MNHN). Clé ou accord à demander, envoi par toi : camptocamp (lettre prête), Skitour, Skitourenguru, Biodiv'Sports (lettre 9 prête), meteoblue, Visorando, Whympr, komoot, Outdooractive (devis), Openrunner, Visugpx, Altituderando (auteur par auteur), TopoPyrénées, CAS ; Strava seulement par connexion de ton propre compte. Sans clé ni accord, AlpiSafe relie seulement, sans recopier ni collecter les pages |
