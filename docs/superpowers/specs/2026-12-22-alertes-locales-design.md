# Alertes locales : suivre une sortie sans compte (lot 4, version locale)

Écrit le 22/12/2026. Décision de la personne le même jour : version locale d'abord, sans compte, sans serveur, sans e-mail ; l'e-mail viendra quand les comptes ouvriront (`docs/cahier-des-charges-technique.md` §2.2, maquette `docs/maquettes/05-alertes-conditions.html`).

## Ce que fait la version locale

- Sur une sortie gardée sur l'appareil (liste « Sorties enregistrées »), le bouton « Suivre les changements » note la sortie dans le stockage local (`alpisafe.suivi.v1`) avec un instantané de départ : date de publication du bulletin SLF et du bulletin Euregio qui couvrent le départ de la trace, et résumé de la prévision du jour de la sortie (isotherme 0 °C maximale, rafales maximales, cumul de précipitations).
- À chaque ouverture du site, et au retour sur l'onglet, chaque sortie suivie est comparée à son instantané (au plus une comparaison toutes les 30 minutes par sortie). Le résultat s'affiche en tête de page, sur toutes les pages, jusqu'à ce que la personne le lise (« Compris ») ou arrête le suivi (« Ne plus suivre cette sortie », un clic, depuis l'alerte ou depuis la liste).
- Rien ne tourne quand le site est fermé : pas de requête en arrière-plan, pas de Notification API, pas de push, aucune donnée personnelle envoyée. Les demandes sont celles déjà faites par la synthèse de la sortie, vers les mêmes fournisseurs (relais d'AlpiSafe pour les bulletins, Open-Meteo pour la prévision, position arrondie) : aucune adresse nouvelle dans la CSP, aucune source nouvelle.

## Détection : fonction pure, réutilisable côté serveur

`src/domain/alerts/changes.ts`, sans réseau ni stockage :

- `detectChanges(précédent, actuel)` rend la liste des changements ;
- `checkFollow(entrée, actuel, { today, now })` décide de l'alerte et rend l'entrée à garder ;
- `forecastDayOf(prévision, date, askedAt)` résume le jour de la sortie ;
- `readFollows(texte)` relit le stockage et écarte ce qui est abîmé.

Côté serveur, il suffira de nourrir `checkFollow` avec l'instantané gardé en base et les données du jour, puis d'envoyer l'e-mail.

## Règles de décision

- Bulletin : changement si la date de publication d'une source diffère de celle de l'instantané. Une source absente (panne, zone non couverte) ou une date inconnue n'est jamais un changement ; la donnée absente ne se comble pas.
- Prévision : seulement si les deux instantanés portent sur le même jour, et pour chaque variable connue des deux côtés. Seuils (réglages, pas des verdicts, dans `ALERT_SETTINGS`) : isotherme 0 °C maximale du jour, 300 m ; rafales maximales du jour, 25 km/h ; cumul de précipitations du jour, 10 mm. La prévision porte sur une maille de modèle (DWD ICON via Open-Meteo), pas sur une pente ni une crête.
- Au plus une alerte par jour et par sortie. Un changement détecté le jour d'une alerte déjà émise attend : l'instantané n'avance pas, le changement ressort le lendemain.
- Une alerte non lue reste affichée tant qu'elle n'est pas fermée.
- Une sortie supprimée ou annulée n'est plus suivie. Hors ligne, rien n'est comparé.

## Textes

Dans `src/i18n/fr.ts`, clé `alerts`. Formule du bulletin : « Le bulletin a changé depuis ta dernière visite (publié le …, source …). Relis-le. » ; de la prévision : « La prévision du … a changé depuis ta dernière visite : … (source Open-Meteo, modèle DWD ICON, prévision lue …). Relis-la. » Jamais de verdict, jamais de consigne.

## Où l'alerte s'affiche (23/12/2026, suite à la relecture de refonte)

- Un bandeau d'une ligne en tête des pages (« 2 sorties suivies ont changé depuis ta dernière visite », bouton « Voir », bouton de fermeture), `role="status"` poli, fermable à la souris et par Échap. 40 px de haut à 1440 et à 375 px (avant : 180 px et 323 px). Sur téléphone, la fin de la phrase reste lue par les lecteurs d'écran mais n'est plus dessinée, pour tenir sur une ligne. Rien sur l'accueil (`/fr`) : la comparaison a lieu, le bandeau non.
- « Voir » mène à `/fr/carte?onglet=sortie&suivi=<id>` : la liste des sorties gardées montre, sous chaque sortie concernée, le détail (source, date de publication ou heure de la demande, chaque changement) et un bouton « Ouvrir cette sortie ». La fiche du détail prend le focus quand l'adresse la demande. Fermer le bandeau ne lit pas l'alerte : « Compris » dans le détail la lit.
- Détection (`changes.ts`), une alerte par jour et par sortie, arrêt en un clic : inchangés. Chargement différé inchangé.

## Limites connues

- Le bulletin de Météo-France n'est pas suivi : la sortie ne garde pas de massif, et AlpiSafe n'en déduit pas de la trace. À ajouter avec un choix de massif sur la sortie.
- La liste du suivi est propre à l'appareil et au navigateur ; elle ne suit pas la personne d'un appareil à l'autre.
- Le code d'alerte est chargé en différé, seulement quand au moins une sortie est suivie : une page sans suivi ne télécharge rien de plus que le chargeur.

## Vérification

`tests/unit/alerts-changes.test.ts` (seuils, bulletin inchangé, données manquantes, une alerte par jour, relecture) ; `tests/e2e/alertes.spec.ts` (suivre, changer les réponses interceptées, voir l'alerte, arrêter en un clic, rien demandé sans suivi, stockage indisponible).
