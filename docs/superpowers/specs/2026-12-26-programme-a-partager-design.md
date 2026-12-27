# Programme de la sortie à donner au groupe, sans compte (lot 11)

Écrit le 26/12/2026. Accord de la personne le même jour (« Oui, lot 11 ») sur cette version : pas de compte, le programme voyage dans le lien, prénoms exclus par défaut.

## Pourquoi

38 répondants sur 53 encadrent des sorties et 11 veulent prévenir un proche. Aujourd'hui, donner sa préparation veut dire envoyer un fichier HTML depuis l'atelier de la carte. Le parcours guidé n'a rien.

**Réussi si** : une personne sans compte ouvre le lien sur son téléphone et lit où va le groupe, quand il part, quand il doit rentrer, qui appeler, et quoi faire s'il ne rentre pas.

**Ce que ce n'est pas** : ni un suivi en direct, ni un SOS, ni un feu vert. Pas de météo ni de bulletin recopiés : ils seraient périmés à la lecture.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **Programme dans le fragment du lien (choisie)** | Rien sur un serveur, rien à ouvrir côté comptes, marche tout de suite | Ne s'éteint pas après l'envoi ; un lien long peut être coupé |
| Lien court, programme en base | S'éteint, se met à jour | Demande les comptes, Supabase Pro et un contrat de traitement |
| Fichier HTML seul | Existe déjà | S'ouvre mal depuis une messagerie de téléphone |

La même matière sort aussi en **texte à coller**, pour les messageries qui coupent les liens et pour qui n'ouvre pas le site.

## Côté envoi : étape « Relire »

Un bloc « Donner le programme », après la feuille et les crédits, avant « Supprimer ». Absent de la lecture sans réseau.

- **Retour prévu** : jour (rempli avec le dernier jour de la sortie quand la date est fixée) et heure. Saisi par la personne, jamais calculé : le parcours n'a pas d'allure de marche.
- **Personne à prévenir** : nom et téléphone, facultatifs.
- **Prénoms du groupe** : case décochée, présente s'il y a des prénoms.
- **Liste de matériel** : case cochée, présente s'il y a une liste.
- Actions : « Partager le lien » (menu de l'appareil quand il existe, sinon « Copier le lien »), « Copier le texte », « Voir ce que verra la personne » (ouvre le lien), « Télécharger le GPX » si une trace est jointe.
- Dit à côté des boutons, jamais caché : le programme est dans le lien, qui le reçoit peut le lire, il ne s'éteint pas, il ne se met pas à jour, AlpiSafe ne le reçoit pas ; la trace n'y est pas.
- Retour, personne à prévenir et cases ne sont **pas enregistrés** : le téléphone d'un tiers n'a pas à entrer dans la sortie ni, plus tard, dans le compte.
- Au-delà de 2 000 caractères, un avis : certaines messageries coupent un lien aussi long ; envoyer le texte ou retirer le matériel. Seuil choisi par prudence, sans source.

## Ce que contient le lien

`/fr/programme#<données>` : JSON à clés courtes, en UTF-8 puis base64url. Pas de compression, pour ne pas dépendre du navigateur qui lit. Le fragment n'est jamais envoyé au serveur ; rien ne passe en requête, ni dans un journal, ni dans l'adresse de référence.

Version, heure de fabrication, titre, état (en préparation, reportée, annulée), lieu (nom, précision, coordonnées à 5 décimales, origine), date ou période, nombre de jours, départ, retour prévu, accès, nuit (refuge et état de la réservation), ce qui ferait changer le plan, repli, heure limite, personne à prévenir, et sur demande prénoms et matériel.

**Jamais dans le lien** : trace, retours de terrain, notes personnelles, prévision, bulletin, identifiant de la sortie.

**Pas d'adresse web dans les données.** Pour camptocamp et OpenStreetMap, seuls l'origine et le numéro de la fiche voyagent ; la page de lecture reconstruit l'adresse avec `src/shared/validation/links.ts`. Un lien fabriqué ne peut donc pas renvoyer ailleurs. Crédit et licence restent affichés.

## Côté lecture : `/fr/programme`

Page sans compte, hors index, hors sitemap, téléphone d'abord. Lue avec défiance : version inconnue, texte coupé, champ trop long, caractères de contrôle ou d'inversion du sens d'écriture sont refusés ou nettoyés ; le texte n'est jamais du HTML ; le téléphone ne devient un lien que s'il en a la forme.

Ordre :
1. Titre, lieu, date. Sortie reportée ou annulée : dit en premier. Date passée : dite.
2. « Écrit le … par la personne qui t'a donné ce lien. AlpiSafe ne l'a pas vérifié. Le plan a pu changer : demande-lui. »
3. Départ, retour prévu, personne à prévenir.
4. Accès, nuit, groupe, matériel. Un champ vide n'apparaît pas, sauf départ, retour et personne à prévenir : « non noté ».
5. Ce qui ferait changer le plan, repli, heure limite.
6. À lire le jour même : liens vers la météo et le bulletin d'avalanche d'AlpiSafe, et le rappel que le programme n'en contient pas.
7. « Pas rentré à l'heure ? » : texte et numéros ci-dessous. Présent aussi quand le lien est vide ou abîmé.

États distincts : lecture en cours, aucun programme dans l'adresse, lien incomplet ou abîmé, version plus récente que la page.

**Sans réseau** : la page est gardée par le service worker, comme la page de repli. Son HTML ne contient aucune donnée de la sortie. Un lien déjà ouvert une fois avec du réseau se relit donc sans, dans le même navigateur.

## Numéros et retard

Avis de `mountain-expert` du 26/12/2026, toutes les pages lues ce jour-là. Aucun pays n'est deviné : les dix sont montrés.

| Pays | À composer | Exception | Source |
|---|---|---|---|
| France | 112 | | https://www.service-public.gouv.fr/particuliers/vosdroits/F33954 |
| Suisse | 1414 | Valais : 144 | https://www.rega.ch/en/about-us/contact/emergency-numbers |
| Italie | 112 | Vénétie : 118 | https://www.cnsas.it/richiesta-di-soccorso/ et https://www.cnsas.veneto.it/ |
| Autriche | 140 | Vorarlberg : 144 | https://bergrettung.at/tipps/notruf-absetzen/ |
| Allemagne | 112 | | https://www.bayernportal.de/dokumente/leistung/67220935277 |
| Slovénie | 112 | | https://www.gov.si/teme/klic-na-112 |
| Liechtenstein | 144 | | https://www.bergrettung.li/ |
| Monaco | 112 | | https://pompiers.gouv.mc/contact |
| Espagne | 112 | | http://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/numeros-urgencia |
| Andorre | 112 | | https://visitandorra.com/en/public-services/in-case-of-emergency/ (office du tourisme, site du gouvernement en panne ce jour-là) |

Sous le tableau : « Le 112 répond aussi dans ces dix pays. Sans aucun réseau, il ne passe pas. Sans carte SIM, ne compte pas dessus. Numéros lus le 26 décembre 2026. » L'Allemagne refuse le 112 sans carte SIM (NotrufV, § 4).

Texte pour le proche : « Si l'heure de retour prévue est passée et que tu n'arrives pas à joindre la personne, appelle les secours du pays de la sortie, ou le 112. Donne-leur ce que tu lis ici : lieu, départ, retour prévu, refuge, matériel. Ce programme montre ce qui était prévu, pas où la personne se trouve. Il ne prévient personne. »

- Aucun délai d'attente : aucune source de secours lue n'en donne. « Appelle » se déduit des textes du Secours Alpin Suisse et du Club Alpin Suisse, qui demandent d'annoncer son heure de retour pour que l'alerte puisse être donnée. Aucune ne l'écrit mot pour mot.
- La règle 6 de `docs/safety-policy.md` exclut tout conseil de sécurité écrit par l'application. Ce texte est une exception, acceptée par la personne le 26/12/2026 (« ok pour l'exception »).
- Jamais ici : un délai, « pas d'inquiétude », « les secours sont prévenus », « suivi », « dernière position », le coût des secours, une consigne de recherche par soi-même.
- Côté envoi, une ligne : « Préviens ton proche quand tu es rentré. »
- Pas vérifié : 140 depuis un téléphone étranger, 112 sans carte SIM hors Allemagne, Espagne et Italie, le 112 italien région par région hors Vénétie.

## Rangement

`src/features/programme/` : `logique/programme.ts` (construire, encoder, relire, texte ; sans React ni réseau), `logique/secours.ts` (numéros, avec source et date de lecture), `composants/ShareProgramme.tsx`, `composants/ProgrammePage.tsx`, `programme.css`, `tests/`. Textes dans `src/shared/i18n/fr-programme.ts`. Route : `src/app/[lang]/programme/page.tsx`. Hors service worker et robots, aucun fichier partagé n'est modifié en profondeur ; `globals.css` ne bouge pas (PR 107 ouverte dessus).

## Vérifié par

- Unitaires : aller-retour exact, accents et emoji, lien coupé à chaque longueur, version inconnue, champs trop longs, caractères d'inversion, faux téléphone, faux numéro de fiche, prénoms absents par défaut, texte complet.
- Parcours, ordinateur et téléphone : préparer, partager, ouvrir dans un autre navigateur sans rien de stocké ; aucune requête ne porte le programme ; lien abîmé ; relecture sans réseau ; page hors index.

## Limites connues

- Un lien donné ne se reprend pas. Le lien qu'on éteint viendra avec les comptes.
- Tant que la protection Vercel du site est active, un destinataire tombe sur une page de connexion Vercel au lieu du programme (constaté le 26/12/2026 : `alpisafe.vercel.app` renvoie vers `vercel.com/sso-api`). Le texte à coller marche sans elle.

## Décisions après la relecture (26/12/2026)

- « Aller au contenu » ne doit pas toucher au fragment : il porterait `#contenu` à la place du programme. Sur cette page, le lien déplace le focus sans changer l'adresse.
- La réservation part avec sa date quand elle est notée : « Confirmée pour le 14 février 2027 ». Une confirmation d'un autre jour ne passe plus pour celle de la sortie.
- Période et nombre de jours vont ensemble : « 3 jours, entre le 1er et le 28 février ».
- L'heure limite garde le nom de son point de passage.
- Départ sur plusieurs jours : celui noté pour le premier jour, sinon l'heure affichée sur « Relire ».
- Texte à coller : les pays qui ont leur propre numéro ou une exception, puis « Ailleurs en Europe : 112 », puis la réserve sur le réseau et la carte SIM et la date de lecture des numéros.
- Lien vide ou abîmé : `fr.emergency112` remplace le texte au proche, qui n'aurait rien à désigner. Les numéros restent.
- Hors ligne : une panne de `/fr/programme` à l'installation ne bloque ni la page de repli ni les mises à jour.
- **Limite acceptée** : « Voir ce que verra la personne » ouvre le lien dans un onglet, il entre donc dans l'historique du navigateur, chez toi comme chez le destinataire. AlpiSafe n'enregistre rien lui-même.
