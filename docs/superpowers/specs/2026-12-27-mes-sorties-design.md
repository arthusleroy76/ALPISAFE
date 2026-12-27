# Mes sorties : tableau de bord et carnet, sans compte (lot 15)

Décidé le 27/12/2026 par le chef d'orchestre, sur la demande « continue la suite du prompt lié à l'analyse du questionnaire ». Les comptes restent éteints : cette version vit sur l'appareil.

## Pourquoi

- C8 de l'analyse : retrouver une préparation et la réutiliser. 74 % des répondants font plus de 15 sorties par an.
- B21 : un carnet des courses faites et souhaitées (une réponse libre).
- Section 4.A de la mission : retrouver les sorties préparées, les prochaines, les alertes, et aller vite aux outils.

Aujourd'hui les sorties gardées se lisent en trois listes (carte, « Préparer », page sans réseau), triées par date d'enregistrement. Aucune ne dit laquelle vient ensuite, et rien ne permet de noter qu'une course est faite.

## Ce que la page montre

Adresse `/fr/sorties`, titre « Mes sorties ». Un seul bloc, dans cet ordre. Une partie vide n'apparaît pas.

| Partie | Ce qui y va | Gestes |
|---|---|---|
| Prochaine sortie | la première sortie à venir ou en cours | « Continuer la préparation » (dernière étape ouverte), « Météo », « Conditions », « Relire » ; le changement signalé si la sortie est suivie |
| Date passée | sorties dont le dernier jour est passé, sans réponse | « Faite », « Reportée », « Annulée » |
| À venir | les suivantes, de la plus proche à la plus lointaine | ouvrir |
| Un jour | sans date, reportées comprises : les courses souhaitées | ouvrir |
| Faites | de la plus récente à la plus ancienne, avec le nombre | relire, noter, repartir de cette sortie |
| Annulées | repliées | ouvrir |
| Garder une copie | un fichier à télécharger, un fichier à reprendre | voir plus bas |

Chaque ligne donne le nom, la date ou la période, le lieu et l'activité, seulement s'ils ont été saisis. Les gestes rares (« Je l'ai faite », « Repartir de cette sortie », « Supprimer ») se rangent derrière un bouton par ligne.

Pas de statistique, de cumul de dénivelé, de série ni de comparaison : ce serait pousser à enchaîner les sorties. Pas de jugement sur la sortie non plus.

## Règles

- **Dernier jour** = date + nombre de jours − 1 (`parseDays`, 1 si vide ou illisible) ; pour une période, sa fin. Une sortie est passée quand son dernier jour est avant aujourd'hui, heure de l'appareil. En cours : aujourd'hui entre les deux, pour une sortie datée seulement. Une période dit quand on pourrait partir, pas qu'on est parti : elle s'affiche sans compte à rebours et se trie à son premier jour, puis à sa fin une fois commencée, pour ne pas passer devant une sortie datée de demain.
- **La personne le dit elle-même.** Une date passée ne rend jamais une sortie « faite » toute seule.
- Nouvel état `faite` dans `OutingStatus`, et nouveau champ `done: { on: string; note: string } | null` dans `SavedOuting` : jour où la course a été faite, et ce qu'on en retient (600 caractères). `null` pour toutes les sorties enregistrées avant.
- « Faite » : le jour est la date de la sortie. Sans date (ou avec une période), le jour est demandé, au plus tard aujourd'hui.
- « Pas faite, finalement » remet l'état « en préparation » sans effacer la note : la redire faite la retrouve.
- Dire une sortie faite arrête son suivi d'alertes, comme l'annulation.
- Partout où le site écrit « Reportée » ou « Annulée », il écrit aussi « Faite » : l'état ne doit jamais tomber dans le cas « sinon » d'un choix à deux branches (en-tête et liste de la carte, fiche, « Relire », bandeau du parcours, liste « Reprendre », programme partagé).
- La carte réenregistre la sortie depuis son propre état : elle doit y porter `done`, sinon un enregistrement l'effacerait.

### Relire une sortie faite

Ajouté le 27/12/2026, après la relecture du lot : « Relire » traitait une sortie faite comme une préparation en cours. La feuille se lit maintenant comme une sortie passée, en ligne, sans réseau et sur papier.

- Pas de liste « À vérifier », de compteur ni de cases « j'ai vérifié ». Ce qui n'a pas été noté tient en une ligne, « Non noté », à la fin de « Renseigné », sans lien.
- Les limites de ce qui est noté restent écrites : prévision lue pour une autre date, notes écrites pour un autre lieu, réservation sans confirmation notée.
- Pas de « Donner le programme ». L'action principale est « Voir mes sorties ».
- « Pas évalué », les bulletins et la prévision gardés restent, avec source et date, sans consigne de relire. Un bulletin expiré ne montre toujours pas son contenu.
- Le tracé des étapes écrit « Non noté » au lieu de « À compléter » et « À revoir ».
- Sans date ni période, la feuille donne le jour où la sortie a été faite.
- « Modifier » reste sur ce qui est noté.

Une sortie annulée garde « À vérifier » et le programme : elle peut être reprise, et le programme sert à dire au groupe qu'elle est annulée (`2026-12-26-programme-a-partager-design.md`).

### Repartir de cette sortie

Crée une nouvelle sortie sans date, en préparation, avec un nouvel identifiant. L'ancienne ne change pas.

- Gardé : nom, lieu, tracé, variante, points de passage, allure et heure de départ, cotation, secteur, nombre de jours, refuges, nuits, plan B et ses déclencheurs, accès, sac, lignes de la checklist.
- Vidé, parce que ça ne vaut que pour ce jour-là : date et période, prévision lue, bulletins lus, notes de terrain, réservation, participants et leurs vérifications, cases cochées, étapes vérifiées, étapes vues, jour fait et note.

### Garder une copie

Les sorties ne sont que dans ce navigateur. Safari les efface après sept jours d'utilisation sans interaction avec le site ; l'application ajoutée à l'écran d'accueil n'est pas concernée, mais garde ses données à part ([WebKit](https://webkit.org/tracking-prevention/), lu le 27/12/2026). Un carnet de plusieurs saisons ne peut pas dépendre de ça.

- « Télécharger une copie » : `alpisafe-sorties-AAAA-MM-JJ.json`, toutes les sorties de l'appareil. La page dit que le fichier contient les traces et les prénoms notés.
- « Reprendre une copie » : lit le fichier sur l'appareil, rien n'est envoyé. Chaque sortie passe par `readSavedOuting`, comme le stockage.
- Une sortie absente de l'appareil est ajoutée, avec son identifiant et sa date d'enregistrement. Une sortie identique est laissée. Une sortie présente dans une autre version n'est **pas** remplacée : la page la nomme, donne la date d'enregistrement des deux versions et propose « Prendre la version du fichier », ou de laisser.
- Le résultat est dit en chiffres : ajoutées, déjà là, illisibles. Un fichier d'un autre genre, trop gros ou abîmé le dit, et rien ne change. Une copie trop grosse pour être reprise le dit dès le téléchargement.

## Où on y arrive

- « Préparer une sortie », première page : la liste « Reprendre » se limite aux trois dernières sorties ni faites ni annulées, suivies de « Toutes mes sorties ».
- « Relire », à la fin : « Voir mes sorties ».
- Pied de page.
- Pas de sixième entrée dans le menu du haut : il est plein sur téléphone. Sur `/fr/sorties`, c'est « Préparer une sortie » qui est marqué comme page courante.

La page est propre à l'appareil : hors index et hors plan du site, comme `/fr/hors-ligne`. Sans réseau, le service worker montre déjà la liste des sorties gardées.

## Écarté

- **Agrandir la liste de la carte** : elle est dans un panneau, derrière une carte à charger, et la moitié des répondants prépare sur téléphone.
- **Attendre les comptes** : le carnet ne sert qu'après plusieurs mois ; le commencer maintenant a plus de valeur que de le synchroniser. Le champ `done` voyage déjà avec la sortie quand elle est gardée dans le compte.
- **Remplacer sans demander à la reprise d'une copie** : on perdrait des changements faits depuis.

## Ce qui reste pour plus tard

Synchronisation entre appareils et liens qu'on partage : avec les comptes. Lieux et itinéraires favoris sans sortie : une sortie « Un jour » en tient lieu.

## Vérifications

Tests unitaires : classement (jour même, plusieurs jours, période, date illisible), état `faite` relu et fusionné, « Repartir » (gardé et vidé), copie (aller-retour, conflit, fichier abîmé). Parcours : page vide, prochaine sortie, date passée puis faite, note gardée après rechargement et après un enregistrement depuis la carte, repartir, télécharger puis reprendre, suppression. Largeurs 412, 768 et 1280 px, clair et sombre. Poids : au plus 300 Ko de JavaScript.
