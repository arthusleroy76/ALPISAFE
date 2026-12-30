# Essai avec les volontaires (lot 46), conception du 30/12/2026

## Besoin
26 répondants au questionnaire veulent essayer AlpiSafe et 24 ont laissé une adresse. On cherche où ils bloquent et ce qu'ils croient que le site affirme. Le protocole est dans `docs/plan-de-tests-par-profil.md` ; l'envoi et l'ouverture de l'accès, faits par la personne, dans `docs/essai-volontaires.md`.

## Choix
- **Une page, `/fr/essai`**, rendue par le serveur, sans code propre au navigateur. On y arrive par l'invitation : aucun lien dans les menus, le pied de page ou « Aller à », `noindex`, absente du sitemap.
- **Cinq missions, une par pratique**, reprises des profils de l'analyse. La page parle à la première personne (« J'encadre des sorties ») et ne montre ni « P1 » ni le mot « persona ».
- **Un but, pas un mode d'emploi.** Dire où cliquer cacherait ce qu'on cherche. Seul le point de départ est donné.
- **Le retour part par la messagerie du testeur**, avec un message prérempli (`mailtoHref`). Rien n'est enregistré par le site : ni formulaire, ni mesure, ni cookie.
- **La question du feu vert est posée à tous** : une donnée prise pour une autorisation de partir est un défaut bloquant.
- Le partage de position en direct est hors essai : il demande les comptes, éteints en ligne.

## Textes
Dans `src/shared/i18n/fr-essai.ts`.

**Titre** : Essayer AlpiSafe
**Description** : Cinq missions à faire chez toi pour dire ce qui bloque dans AlpiSafe.
**Sommaire** : Avant de commencer · Choisis une mission · Raconte ton essai

### Avant de commencer
- N'envoie rien à ton proche ni à ton groupe : c'est un essai. Relis seulement le message et la fiche.
- Une seule mission suffit. Arrête-toi au bout d'un quart d'heure, même sans avoir fini : savoir où tu t'es arrêté est déjà une réponse.
- Fais-la chez toi, sur l'appareil qui te sert d'habitude à préparer tes sorties.
- La page ne dit pas où cliquer. Si tu ne trouves pas, c'est le site qu'il faut corriger.
- Aucun compte à créer : la sortie que tu prépares est gardée sur ton appareil.

Avertissement : AlpiSafe est un prototype : des données manquent, d'autres peuvent être fausses. Ne décide pas d'une vraie sortie avec cet essai. Pour une vraie sortie, lis les services officiels : météo et vigilance, bulletin d'avalanche dès qu'il peut y avoir de la neige, Vigicrues près d'une rivière, arrêtés d'accès. Ils ne couvrent pas tout.

### Choisis une mission
Chaque mission : un titre, le but, « À noter », un lien de départ, un lien « Raconter cette mission ».

1. **J'encadre des sorties** (départ : `/fr/preparer`, « Préparer une sortie »)
   - But : Prépare pour un groupe une sortie que tu connais bien. Retrouve la météo du point haut, le bulletin d'avalanche et un refuge, puis obtiens la fiche ou le message que tu donnerais aux participants, sans l'envoyer.
   - À noter : ce que tu serais quand même allé vérifier sur un autre site.
2. **Je veux les données brutes** (départ : `/fr/meteo`, « Ouvrir la météo »)
   - But : Pour un sommet que tu connais, compare ce que plusieurs modèles annoncent à la même heure. Pour chaque valeur qui compte pour toi, retrouve la source, la date et l'altitude.
   - À noter : une valeur dont tu n'as pas trouvé la source, la date ou l'altitude, et une donnée que tu attendais ici.
3. **Je cherche un itinéraire à mon niveau** (départ : `/fr/preparer`, « Préparer une sortie »)
   - But : Pars d'un lieu que tu connais. Trouve un itinéraire à ton niveau, lis sa cotation, puis prépare le sac.
   - À noter : un mot, un chiffre ou une cotation que tu as dû deviner.
4. **Je sors sans neige** (départ : `/fr/preparer`, « Préparer une sortie »)
   - But : Prépare une randonnée, une grande voie ou un trail. Cherche l'horaire estimé, ce que la météo annonce sur les orages, et ce que le site dit ou ne sait pas sur les accès. Si une rivière est proche, regarde les stations de débit.
   - À noter : ce que ces écrans ne t'apprennent pas, et ce qui manque pour ton activité.
5. **Je pars souvent en solo** (départ : `/fr/preparer`, « Préparer une sortie »)
   - But : Prépare une sortie et le message pour le proche qui donnerait l'alerte si tu ne rentrais pas, sans l'envoyer. Ensuite, toujours chez toi, passe en mode avion et rouvre ta sortie.
   - À noter : ce que tu n'as pas retrouvé sans réseau.

### Raconte ton essai
- Quatre questions :
  1. As-tu réussi : oui, en partie ou non ?
  2. Où as-tu hésité ?
  3. Un écran, un mot ou une couleur pouvait-il faire penser « on peut y aller » ou « pas de danger ici » ? Lequel ?
  4. Qu'as-tu voulu faire sans pouvoir ?
- Le lien de chaque mission ouvre ta messagerie avec ces questions. Le site ne voit ni ton message ni ton adresse ; une seule personne le lit, sans délai garanti.
- N'y mets ni information de santé, ni numéro de téléphone, ni nom d'une autre personne.
- Une erreur qui pourrait tromper quelqu'un en montagne passe avant tout le reste : écris-la, même sans finir la mission.
- Ce n'est pas un canal de secours : en cas d'urgence, appelle le 112.
- Sans messagerie sur cet appareil, écris à [adresse].

**Message prérempli** : objet « AlpiSafe, essai : [titre de la mission] » ; corps : appareil et navigateur, temps passé, les quatre questions, puis la ligne « À noter » de la mission, chacune suivie d'un blanc.

## Buts contrôlés dans le code, le 30/12/2026
- **Aucun départ sur `/fr/carte/outils`** : c'est l'ancienne carte, sortie du menu le 29/12 (`2026-12-29-sortir-de-l-ancienne-carte-design.md`). Un volontaire croirait essayer une vieille version ; l'essai porte sur le site actuel.
- **Mission 2** : `/fr/meteo` compare les modèles et dit source, date et altitude. Il ne donne aucune hauteur de neige, mesurée ou modélisée : le but ne la demande plus, « À noter » recueille la donnée attendue. Depuis la branche `meteo/neige-dans-la-page` (30/12), la page donne les deux, dans « Hauteur de neige au sol ».
- **Mission 3** : depuis `/fr/preparer`, la recherche autour du lieu liste les itinéraires, la cotation camptocamp s'affiche après le choix, le sac est sous « Matériel » à l'étape Organisation. La liste ne montre ni cotation ni filtre, et un chemin OpenStreetMap choisi n'affiche pas de cotation : le but ne l'explique pas au testeur, l'essai doit le montrer.
- **Mission 4** : ni canyon ni trail ne sont des activités proposées. L'expert montagne a retiré canyon (ni activité ni cotation) ; le trail se prépare sans activité, et « À noter » recueille ce qui manque. L'horaire estimé demande une trace (itinéraire ou GPX). Les règles d'accès sont des liens sortants de l'étape Conditions.
- **Missions 1 et 5** : atteignables depuis leur départ.

## Vérifications
- Test unitaire : cinq missions, chacune avec un départ existant ; objet et questions présents dans chaque message ; adresse complète sous 2 000 caractères.
- Parcours : la page s'ouvre, ne déborde pas à 375 px, aucune erreur axe, `noindex`, chaque départ répond, aucun lien vers elle depuis les menus.
- Chaque but est atteignable depuis son départ dans le site actuel, contrôlé dans le code et les parcours existants. Un but hors d'atteinte se corrige dans ce document avant la page.
