# Ce qui attend une demande (10/12/2026)

Tout ce que le code ne peut pas faire seul : un clic, un compte, une clé, une lettre, un achat ou un choix. Le reste avance sans demander. Détails : `reste-a-faire.md`, `sources-et-licences.md` ; lettres prêtes : `demandes-autorisation.md`.

## 1. À faire toi-même (compte, clé, clic)

| # | Quoi | Pourquoi | Débloque |
|---|---|---|---|
| 1.1 | Pousser avec « Push origin » dans GitHub Desktop | Le terminal n'a pas d'accès à GitHub. **Chaque envoi sur `main` met à jour le site en ligne** (alpisafe.vercel.app, derrière la protection d'accès) | Les commits locaux en ligne, la CI |
| 1.3 | Projet Supabase créé par la personne le 14/12/2026, région Paris, offre Free. Reste : passer en Pro avant la première donnée d'utilisateur (coût à confirmer) et signer le DPA. Pour essayer en local : poser `NEXT_PUBLIC_SUPABASE_URL` et la clé publique dans `.env.local`, `NEXT_PUBLIC_ACCOUNTS_ENABLED=true`, et régler dans Supabase l'URL de redirection `http://localhost:3000/fr/compte/retour`. Avant d'allumer en ligne, aussi dans Supabase (relecture sécurité du 17/12) : « Confirm email » activé, longueur minimale du mot de passe à 10, « Secure password change » activé, un CAPTCHA (hCaptcha ou Turnstile), URL de redirection en liste blanche. Pour essayer les sorties dans le compte : migrations lancées dans le projet le 17/12/2026 et vérifiées dans la base : `20261217000000_sorties.sql` (RLS activée et forcée, 4 politiques, aucun droit pour anon, pas de TRUNCATE pour authenticated, 2 déclencheurs, suppression en cascade) et `20261217010000_supprimer_mon_compte.sql` (security definer, exécution refusée à anon et public, permise à authenticated). Pas encore essayées avec un vrai compte. `20261217020000_suppression_mot_de_passe_recent.sql` lancé aussi le 17/12/2026 et vérifié (la fonction exige un mot de passe tapé depuis moins de 5 minutes ; droits inchangés) | Aucune donnée d'utilisateur sans base sauvegardée et contrat de traitement | Sprint 4 (suivi GPS) et sprint 5 (marketplace) |
| 1.7 | Migration `supabase/migrations/20261218000000_partage_en_direct.sql` lancée dans le projet Supabase le 18/12/2026, avec l'accord de la personne, et vérifiée dans la base : RLS activée et forcée sur `partages` et `positions_partagees`, aucun droit direct pour `anon`, lecture et suppression seulement pour `authenticated` sur `partages`, aucun droit direct sur les positions, `voir_partage` seule fonction ouverte à `anon` (réponse `inconnu` avec un faux jeton). `pg_cron` est accepté sur l'offre Free : la purge horaire `purger-partages-expires` est active. Reste : essayer avec un vrai compte, et lever la protection Vercel du site, qui demande aujourd'hui une connexion Vercel aux proches. | Le partage en direct reste éteint en ligne tant que les comptes le sont ; un lien envoyé aujourd'hui s'arrêterait à la connexion Vercel | Essai du partage avec un vrai compte, puis ouverture avec les comptes |
| 1.4 | Demander une clé DATAtourisme (formulaire « Utiliser les données ») | Formulaire envoyé par la personne le 14/12/2026, clé attendue ; à poser dans `.env.local` sous `DATATOURISME_API_KEY` | Hébergements en plus de refuges.info |
| 1.6 | Faire relire par un juriste : `confidentialite-brouillon.md`, `conditions-brouillon.md`, `moderation-policy.md`, `safety-policy.md`, `responsibility.md` | Brouillons jamais relus | Publication de ces pages |
| 1.8 | Hydrologie suisse : **plus nécessaire depuis le 28/12/2026** pour les débits, lus sans compte sur LINDAS (lot 27). Le compte de transfert de fichiers de l'OFEV ne servirait que si ce jeu, marqué provisoire, disparaissait | Constat du 28/12/2026 : l'OFEV publie ses mesures sur `lindas.admin.ch` sous « Open use » (`sources-et-licences.md`). Aucune lettre à envoyer | Rien |
| 1.9 | Clé de l’API Skitour, gratuite : 1) te connecter sur skitour.fr, ouvrir la page de modification de ton profil et y récupérer la clé ; 2) la saisir toi-même dans `.env.local` sous `SKITOUR_API_KEY` ; 3) la saisir toi-même dans Vercel (Settings, Environment Variables) sous le même nom, puis redéployer (la clé est lue au build). Ne la donne jamais dans le chat. Ensuite, un premier essai réel est à faire : le code n’a jamais été essayé avec une vraie clé (`superpowers/specs/2026-12-24-skitour-api-design.md`) | Une clé = une application ; 1 000 demandes par 24 h | Topos de ski de Skitour dans Explorer ; sans clé, rien ne change |
| 1.10 | Seulement si les stations automatiques sont choisies : souscrire à l'API « Package Observations » de Météo-France (gratuit) | Marche à suivre dans `avalanche-france-couverture.md`. La clé du bulletin suffira peut-être : à essayer. Jamais de clé dans le chat ni dans le code. | Mesures heure par heure en altitude, Corse comprise |

## 2. Lettres à envoyer (brouillons prêts, rien n'est parti)

Toutes dans `demandes-autorisation.md`. À relire, compléter entre crochets, envoyer de ton adresse. Rien n'est repris avant une réponse écrite.

| # | À qui | Question | Section |
|---|---|---|---|
| 2.1 | Club Alpin Suisse (**envoyée par la personne le 14/12/2026**, réponse attendue) | Reprise de ses listes de matériel ; usage de ses échelles de cotation | 1 |
| 2.2 | FFRandonnée (**envoyée par la personne le 14/12/2026**, réponse attendue) | Reprise de « Préparer son sac à dos » ; usage de sa cotation | 2 |
| 2.3 | camptocamp (**envoyée par la personne le 14/12/2026**, réponse attendue) | Usage de ses itinéraires, limites acceptables de l'API | 3 |
| 2.4 | IGN (**réponse générale reçue**, transmise le 29/12/2026 : gratuit, même payant, avec « ©IGN – nom du produit » ; reste à confirmer que la couche est un produit IGN, et sa date) | Licence de la carte des pentes, date de mise à jour | 4 (neuf) |
| 2.5 | FFME (**envoyée par la personne le 14/12/2026**, réponse attendue) | Usage de ses échelles de cotation | 5 (neuf) |
| 2.6 | refuges.info (**non envoyée** : la personne choisit de ne pas demander, 14/12/2026) | Usage de l'API, question du « non commercial » | 6 (neuf) |
| 2.7 | avalanche.report (Euregio) | Licence des bulletins CAAML : rien n'est branché sans réponse | 7 (neuf) |
| 2.8 | SLF | Usage de l’API par un relais, mention, avertissement ; lien de retour (`pro.slf.ch/reply/public/#/`) | 8 (neuf) |
| 2.9 | Clubs, gardiens et parcs (**aucune envoyée**, 25/12/2026) | Ouverture, gardiennage et local d'hiver des refuges ; licence des listes | dossier `partenaires/README.md`, avec l'ordre d'envoi |
| 2.10 | Land Tirol (opendata@tirol.gv.at, **non envoyée**, 28/12/2026) | Courriel d'information sur l'adresse de l'application, demandé par les conditions du Land (https://www.tirol.gv.at/data/nutzungsbedingungen/) ; licence à confirmer : CC0 sur la fiche data.gv.at des zones de repos, CC BY 4.0 avec clauses ajoutées sur la page du Land. Vérifier au passage la mention demandée pour les stations du Tyrol, déjà branchées | Zones de repos et de protection du Tyrol dans « Zones protégées » |
| 2.11 | FFCAM (**non envoyée**, 02/01/2027) | Reprise des dates de gardiennage, places, contacts et prix de ses refuges, interdite sans accord écrit | 10 (neuf) |

Lettres à rédiger (aucun brouillon, 28/12/2026) :

- Land Salzbourg : licence et date du fichier des zones protégées (la fiche du jeu ne porte pas la licence, le fichier date du 06/03/2020), pour les zones protégées de Salzbourg.
- Région de Vénétie : licence de la couche des parcs et réserves (la règle générale du géoportail ne la couvre pas et sa fiche répondait 500), pour les parcs de Vénétie.

## 3. Achats ou services à choisir avant l'ouverture publique

Aucun achat ne se fait sans ton accord, montant compris.

| # | Quoi | Pourquoi |
|---|---|---|
| 3.1 | Offre payante d'Open-Meteo | Décision du 30/11 : gratuit tant que le prototype reste privé |
| 3.2 | Overpass payant ou instance à nous, **seulement si le trafic grossit** | Solution gratuite en place depuis le 22/12/2026 (aucune dépense) : ovp.dresel.systems, puis overpass.private.coffee, puis overpass-api.de, essayées l’une après l’autre (`sources-et-licences.md`, section « Instances Overpass de secours »). Aucune garantie de service. À reprendre si les pannes reviennent, si un opérateur le demande ou avant une offre payante (comparatif : section « Remplaçant d’Overpass »). À vérifier par toi : si la variable `NEXT_PUBLIC_OVERPASS_URL` existe dans Vercel, la supprimer, sinon les secours restent inactifs |
| 3.3 | Instance Photon à nous (recherche de lieux) | Le service public est « sans garantie », limité en cas d'usage intensif |
| 3.4 | Protection du relais camptocamp (limite par adresse IP ou anti-robot, par exemple le pare-feu de Vercel) | N'importe qui peut épuiser le quota de 30 demandes par minute, et camptocamp devient « occupé » pour tous. Le code est simple ; le choix du service et son coût éventuel sont à toi |
| 3.5 | Radar des précipitations : accord commercial avec RainViewer, ou autre radar couvrant tout l'arc alpin (OPERA en CC BY 4.0, à traiter nous-mêmes) | Page API de RainViewer (lue le 14/12) : « personal and educational use only », aucune garantie. Branché le 14/12 pour le prototype privé, sur ton choix « avec tout » |

## 4. Choix ou retours qui n'attendent que toi

| # | Question |
|---|---|
| 4.3 | Seuil « information ancienne » à 5 ans : le garder ? |
| 4.4 | Nom de l'onglet de recherche de lieux et forme du repère |
| 4.5 | Sortie enregistrée seulement dans le navigateur, sur demande : à confirmer |
| 4.6 | Accueil : trace sur le relief, intensité des animations, aspect du relief, éclat du fil |
| 4.7 | Pages massifs (`/fr/massifs`, faites le 10/12) : elles restent hors index et hors sitemap tant qu'elles sont minces. Les ouvrir à l'indexation, et avec quel contenu en plus ? (textes sourcés, changements datés, pas de description inventée) |
| 4.10 | Confirmer auprès de GLAMOS la licence des variations de longueur (CC BY 4.0 sur la page DOI, non commercial dans le CSV) |
| 4.11 | Glaciers français et italiens (RGI 7.0, région 11) : la page NSIDC ne nomme aucune licence pour les données, elle demande seulement de citer le jeu ; le « CC BY 4.0 » de rgidata.org couvre le site et le guide, pas explicitement les contours. Le téléchargement demande un compte NASA Earthdata (à créer par toi). Écrire au RGI Consortium ou à NSIDC User Services pour confirmer usage commercial et redistribution simplifiée ? Rien n'est branché d'ici là. |
| 4.12 | Glaciers hors Suisse (constat du 22/12/2026, `docs/superpowers/specs/2026-12-22-glaciers-hors-suisse-sources.md`) : décider si on branche le Haut-Adige (CC BY 4.0, 1997/2005/2017) et l'Autriche (GI 1 à GI 3 puis GI 5) en premier. Aucun compte ni courriel n'est nécessaire pour ces deux-là |
| 4.13 | Glaciers français : écrire au laboratoire IGE (Grenoble, équipe d'Antoine Rabatel, auteur de l'inventaire Gardent et al. 2014) pour demander si les contours 1967-71, 2003 et 2006-09 se téléchargent quelque part et sous quelle licence (redistribution simplifiée, usage commercial). Ou interroger GLIMS (NSIDC-0272) et NSIDC User Services sur la licence. Rien n'est envoyé |
| 4.14 | Haut-Adige : confirmer par courriel à l'Ufficio Idrologia e dighe de la province de Bolzano que les services WFS du catasto (CC0, 1997 à 2023) peuvent être interrogés par une application publique. Facultatif tant que le Zenodo suffit |
| 4.15 | Avalanche en France (24/12/2026) : ajouter ou non les stations automatiques heure par heure (proposition 4 de `avalanche-france-couverture.md`) ; les quatre autres sont choisies |
| 4.16 | Routes et cols (28/12/2026) : écrire à Bison Futé (contact du site `bison-fute.gouv.fr`) : « Le fichier des évènements du réseau routier national non concédé contient aussi des fermetures de routes départementales de Savoie. La Licence Ouverte 2.0 annoncée les couvre-t-elle, et quelle mention citer ? » En attendant, elles sont affichées avec leur émetteur ; en cas de refus, les retirer du relais. Rien n'est envoyé |
| 4.17 | Quatre liens de la page des sites (28/12/2026) à ouvrir une fois à la main, car la lecture automatique n'a pas pu les confirmer : https://www.openrunner.com/, https://www.vorarlberg.at/lawine, https://www.meteo.ad/estatneu et https://www.regione.vda.it/trasporti/. Un lien mort se retire dans le registre des sites |
| 4.18 | Catalogne (28/12/2026) : ouvrir la page de licence donnée par la fiche des cars interurbains (`bca2-b4i3`) et confirmer que la « Llicència oberta d'ús d'informació - Catalunya » couvre ce jeu, usage commercial compris. En attendant, Mou-te reste un lien |
| 4.19 | Espagne, incidents routiers de la DGT (28/12/2026) : la fiche du point d'accès national répondait 503, sa licence n'est pas lue. L'ouvrir et la noter dans `sources-et-licences.md` avant tout branchement. En attendant, la DGT reste un lien |
| 4.20 | Navarre, incidents routiers (28/12/2026) : ouvrir dans un navigateur https://gobiernoabierto.navarra.es/es/aviso-legal et vérifier qu'aucune clause ne contredit la licence CC BY 4.0 annoncée sur la page du jeu (usage commercial, redistribution, mention à citer). La lecture directe a échoué : seule une copie d'Internet Archive du 10/05/2026 a été lue. En attendant, le site affiche les incidents avec « Fuente de los datos: Gobierno de Navarra » et la licence ; la source se coupe avec `NAVARRA_ROADS_URL=off` |
| 4.21 | Horaires hors de Suisse (28/12/2026). Des fichiers GTFS ouverts existent pour Chamonix Mobilité et Zou! Proximité (Licence Ouverte 2.0) et pour le Tyrol du Sud (CC0 lu dans la métadonnée seulement, conditions à lire) : ils donneraient les départs près de ces vallées, sans envoyer de position à un tiers. Il faudrait une préparation chaque nuit par GitHub Actions et une publication par GitHub Pages : à activer dans les réglages du dépôt (« Pages », source « GitHub Actions ») après ton accord. À savoir : `static.data.gouv.fr/resources` et `www.data.gouv.fr/api/1/datasets/r/` sont interdits aux robots par leur `robots.txt`, l'automate ne peut pas les utiliser. Veux-tu ce lot ? |

Réglé le 11/12/2026, à la question « Tu valides les couleurs des orientations et des pentes calculées (4.8, 4.9) ? », réponse « Oui, je valide » : orientations en bleus et verts d'eau (nord sombre, sud pâle) ; pentes calculées avec les classes et couleurs de l'IGN. Le 14/12, à la question « Tu gardes 25° pour les orientations et le zoom 12 pour les pentes calculées ? », réponse « Oui, garde-les » : seuils gardés.

Réglé le 14/12/2026 (1.2) : clé Windy Webcams créée par la personne, posée dans `.env.local` et dans Vercel (Production). Vérifié en local et en ligne autour de 46,00, 9,60 : 13 webcams, images chargées, aucune erreur dans la console. La publicité éventuelle du lecteur timelapse n'a pas été vérifiée (le site n'affiche que des images).

Réglé le 14/12/2026 (1.5) : éditeur particulier non professionnel, anonyme (choix de la personne). Page `/fr/mentions-legales` faite : contact par e-mail (adresse provisoire, à remplacer par une adresse dédiée) et hébergeur Vercel Inc. (adresse relevée le 14/12 par recherche web dans les textes de Vercel). Aucune adresse personnelle sur le site ni dans le dépôt. À faire relire (1.6) ; l'anonymat ne tiendra plus avec la marketplace à commission.

Réglé le 14/12/2026 (1.7) : conditions particulières du portail Météo-France lues (texte collé par la personne), relevé dans `sources-et-licences.md`. Aucun obstacle vu pour le relais du bulletin, qui affiche source, date de diffusion et Licence Ouverte 2.0. Reste, pour le juriste et avant ouverture publique : la licence et les quotas sur la page de l'API.

## 5. Adhésion à l'association camptocamp (conditions d'API du 19/12/2026)

| # | Quoi | Détail |
|---|---|---|
| 5.1 | Adhérer à l'association Camptocamp en tant que personne morale, chaque année, **avant tout trafic régulier** | Demandé par ses conditions d'API (https://api.camptocamp.org/articles/1975413, texte encore marqué « brouillon », lu le 24/12/2026) : projets professionnels, commerciaux ou applications à trafic régulier, sans seuil chiffré. **Prix lu le 24/12/2026** sur https://www.helloasso.com/associations/camptocamp-association/adhesions/adhesions-2026-camptocamp-association : adhésion personne morale **100 € par an** (campagne 2026, valable jusqu'au 31/12/2026 ; tarif 2027 pas encore publié). Il faut une personne morale (société, association) : AlpiSafe est aujourd'hui édité par un particulier. Paiement par toi seulement |
| 5.1 bis | Projet bénévole : écrire à l'association | Les conditions invitent les projets « purement bénévoles, académiques ou associatifs » à la contacter. Adresse lue le 24/12/2026 (article 106727) : board@camptocamp.org. Lettre envoyée par toi le 24/12/2026 (`demandes-autorisation.md`, section 3 bis), réponse attendue |
| 5.2 | Sans adhésion ni réponse au moment d'ouvrir au public | Couper la source : `NEXT_PUBLIC_C2C_URL=off` dans Vercel |

