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

À compléter avec l'avis de `mountain-expert`.

## Rangement

`src/features/programme/` : `logique/programme.ts` (construire, encoder, relire, texte ; sans React ni réseau), `logique/secours.ts` (numéros, avec source et date de lecture), `composants/ShareProgramme.tsx`, `composants/ProgrammePage.tsx`, `programme.css`, `tests/`. Textes dans `src/shared/i18n/fr-programme.ts`. Route : `src/app/[lang]/programme/page.tsx`. Hors service worker et robots, aucun fichier partagé n'est modifié en profondeur ; `globals.css` ne bouge pas (PR 107 ouverte dessus).

## Vérifié par

- Unitaires : aller-retour exact, accents et emoji, lien coupé à chaque longueur, version inconnue, champs trop longs, caractères d'inversion, faux téléphone, faux numéro de fiche, prénoms absents par défaut, texte complet.
- Parcours, ordinateur et téléphone : préparer, partager, ouvrir dans un autre navigateur sans rien de stocké ; aucune requête ne porte le programme ; lien abîmé ; relecture sans réseau ; page hors index.

## Limites connues

- Un lien donné ne se reprend pas. Le lien qu'on éteint viendra avec les comptes.
- Tant que la protection Vercel du site est active, un destinataire tombe sur une page de connexion Vercel au lieu du programme (constaté le 26/12/2026 : `alpisafe.vercel.app` renvoie vers `vercel.com/sso-api`). Le texte à coller marche sans elle.
