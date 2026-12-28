# Confidentialité : brouillon du 5/12/2026, mis à jour le 15/12/2026 (suivi GPS solo)

**Statut : brouillon d'ingénierie, à faire relire par un juriste avant l'ouverture publique. Ce n'est pas la politique publiée.** Il décrit ce que fait le site **aujourd'hui**, tel que vérifié dans le code ; la mise à jour s'impose à chaque nouvelle fonction.

## Qui traite quoi
Éditeur : à renseigner (nom, adresse, contact : **non écrits, à compléter par la personne**). Hébergeur : Vercel (offre Hobby, voir `deploiement.md`).

## Données et finalités, aujourd'hui
| Donnée | Où elle reste | Envoyée à | Pourquoi |
|---|---|---|---|
| Trace GPX importée | ton navigateur, en mémoire ; sur ton appareil seulement si tu enregistres la sortie | **personne** (aucun serveur d'AlpiSafe) | lire profil, horaire, fiche |
| Sorties, modèles de checklist, matériel, préférences d'affichage | stockage de ton navigateur (`localStorage`, IndexedDB), seulement sur ton geste | personne | te les rendre à la prochaine visite |
| Note d'une course faite (« Mes sorties ») | avec la sortie, dans ton navigateur (et dans ton compte si tu y gardes la sortie, comptes éteints en ligne) | **personne** | retrouver ce que tu retiens d'une course |
| Copie de tes sorties (« Télécharger une copie ») | un fichier que tu gardes où tu veux ; il contient les traces, les notes, les prénoms notés et les refuges ; reprise d'une copie : le fichier est lu sur ton appareil | **personne** (rien n'est envoyé) | ne pas perdre ton carnet si le navigateur efface ses données |
| Trace GPS enregistrée (onglet Trace, bouton « Enregistrer ma trace ») | ta position, demandée au navigateur seulement après ce bouton ; les points gardés dans IndexedDB sur ton appareil, tant que tu ne la supprimes pas | **personne** (aucun serveur d'AlpiSafe ; le partage en direct est un geste à part, ligne suivante) | mesurer ta trace, la reprendre après un rechargement, l'exporter ou l'ouvrir comme une trace importée |
| Partage en direct (avec un compte, onglet Trace, bouton « Partager ma trace en direct », comptes éteints en ligne) | les points de ton suivi GPS lancé, **seulement après que tu as créé un lien** ; le jeton clair reste sur ton appareil, seule son empreinte est gardée sur le serveur | **Supabase (Paris)**, puis toute personne qui a le lien, tant qu'il est valide (4 h à 3 jours, au choix) ; liens Garmin facultatifs que tu fournis, affichés tels quels | montrer ta trace à tes proches ; positions effacées à l'arrêt, à la révocation et après expiration (purge automatique chaque heure, donc jusqu'à une heure après l'expiration, plus un nettoyage à chaque création de partage) ; base légale : ton consentement, retiré à tout moment par l'arrêt du partage |
| Programme donné par un lien (« Donner le programme ») | dans le lien lui-même, après le `#` : le navigateur ne l'envoie à aucun serveur ; retour prévu, nom et téléphone de la personne à prévenir ne sont pas enregistrés par AlpiSafe ; un lien ouvert reste dans l'historique du navigateur, comme toute adresse | **personne** par AlpiSafe ; toute personne à qui tu donnes le lien ou le texte, et la messagerie que tu utilises | dire au groupe ou à un proche ce qui est prévu ; prénoms ajoutés seulement si tu coches la case ; le lien ne s'éteint pas |
| Images de carte (fond, relief, pentes) | — | fournisseurs de tuiles (OpenFreeMap, Mapterhorn, IGN Géoplateforme) : zone affichée, adresse IP et informations techniques habituelles | afficher la carte |
| Neige vue du satellite | — | NASA GIBS (États-Unis), seulement quand la couche est choisie : zone affichée, jour demandé, adresse IP et informations techniques habituelles | afficher la couche |
| Recherche de lieux | — | IGN ou Photon (komoot), seulement au lancement de la recherche : texte tapé | trouver un lieu |
| Prévision météo | — | Open-Meteo (Suisse), à la demande : coordonnées arrondies à ~10 m ; leurs journaux peuvent les garder (90 jours selon leurs conditions lues le 30/11/2026) | prévision d'un point |
| Modèles à maille fine, écart entre scénarios | — | Open-Meteo (Suisse), au clic : mêmes coordonnées arrondies à ~10 m, les scénarios sur `ensemble-api.open-meteo.com`, mêmes journaux | comparaison de modèles |
| Bulletin d'avalanche | — | **ton navigateur demande à AlpiSafe**, qui lit le SLF au plus toutes les dix minutes ; le point n'est pas envoyé | bulletin de la zone |
| Avalanches signalées (Euregio, Carinthie) | — | **ton navigateur demande à AlpiSafe**, qui lit avalanche.report au plus toutes les 30 min par région ; seul le numéro de région part, aucune coordonnée ; aucune donnée sur les personnes n’est relayée | liste et points des avalanches signalées |
| Refuges | — | refuges.info, à la demande : un rectangle autour de la zone ; ouvrir une fiche envoie son numéro | hébergements trouvés |
| Webcams (si activées) | — | AlpiSafe puis Windy : un rectangle autour du centre de la carte, jamais ta trace | images de webcams |
| Journaux techniques de l'hébergeur | Vercel | — | exploitation, sécurité (durée à vérifier chez Vercel) |

## Ce qui n'existe pas
Aucun compte, aucun cookie de suivi, aucune mesure d'audience (`analytics-plan.md`), aucune publicité, aucune vente de données.

## Tes droits
Ce que tu as enregistré est sur ton appareil : tu le supprimes toi-même (boutons de suppression, ou vider les données du site). Pour les journaux d'hébergement : contact à indiquer.

## Ce qui changera avec les comptes (marketplace, suivi GPS)
Base de données Supabase en région UE (décision du 4/12/2026) : données de compte, annonces, photos, messages, positions partagées. Il faudra : contrat de traitement signé (DPA, à demander à Supabase), durées de conservation écrites, base légale pour chaque finalité, information claire au moment de la collecte, suppression sur demande, consentement explicite pour tout partage de position. Voir `moderation-policy.md` et `sources-et-licences.md`.

## À faire avant l'ouverture publique
1. Identifier l'éditeur et le contact. 2. Vérifier la durée de conservation des journaux Vercel. 3. Relecture juridique. 4. Page publique `/fr/confidentialite` (non créée) et lien dans le pied de page. 5. Confirmer si une bannière de consentement est nécessaire (aucun témoin de suivi aujourd'hui).
