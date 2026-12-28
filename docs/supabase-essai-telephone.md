# Essai sur un vrai téléphone : réseau gardiens

Avant : suis le [guide du projet de test](supabase-projet-de-test.md) jusqu'à l'étape 10. L'étape 9 doit avoir été lancée avec `--garder`. Le téléphone est sur le même Wi-Fi que l'ordinateur, qui reste allumé avec le site lancé. Si ce Wi-Fi isole les appareils entre eux, branche l'ordinateur sur le partage de connexion du téléphone (fait le 27/12/2026).

Comptes : `administrateur.alpisafe@exemple.test`, `gardien.alpisafe@exemple.test`, `gestionnaire.alpisafe@exemple.test` et `contributeur.alpisafe@exemple.test` (ou ton adresse `+rôle`), avec le mot de passe des essais.

Tout est fictif, refuges compris. Ils sont nommés « Fiche absente du catalogue » (espace gardien) ou « absent du catalogue » (administration). C'est attendu. Tu ne pourras donc **pas** voir sur téléphone :

- accorder une habilitation : la recherche de l'administration ne propose que les refuges du catalogue ;
- envoyer une demande de rattachement : la recherche ne propose, elle aussi, que les refuges du catalogue. La demande d'exemple laissée par `--garder` permet d'essayer la réponse de l'administrateur et ce que lit la personne ;
- le bloc « Déclaré par le refuge » d'une fiche publique : un refuge fictif n'a pas de fiche.

Téléphone : ________ Système : ________ Navigateur et version : ________ Date : ________

Adresse du site : `http://________:3000` (note-la avant de quitter l'ordinateur).

Au moins un iPhone (Safari) ou un Android (Chrome).

## Accès et connexion

En HTTP, tu peux être déconnecté au bout d'environ une heure : les cookies renouvelés par le serveur sont réservés au HTTPS. Ce n'est pas un défaut du site, reconnecte-toi (déduit du code, non essayé).

- [ ] Ouvre l'adresse notée ci-dessus, suivie de `/fr/compte`. Tu dois voir la page Compte. Sinon : même Wi-Fi ? le Mac a-t-il demandé d'autoriser les connexions entrantes ? Toujours rien : passe par le partage de connexion du téléphone et redemande l'adresse à Claude.
- [ ] Onglet « Se connecter », compte administrateur. Tu dois voir « Connecté avec … » et « Mes refuges ».
- [ ] Ferme le navigateur, rouvre la page. Tu dois rester connecté.

## Administration (`/fr/refuges/administration`)

- [ ] Onglet « À valider » : la proposition « matelas » du contributeur est là. « Accepter ». Tu dois voir « Proposition acceptée ».
- [ ] Onglet « Habilitations » : la liste montre les habilitations d'essai. Elle se lit et se touche du pouce.
- [ ] Onglet « Publiées » : choisis un refuge fictif. Ses déclarations en cours et à venir sont là, chacune avec « Retirer ». Ne retire rien : la suite s'en sert.
- [ ] Les six onglets tiennent dans l'écran ou se font défiler.

## Demande de rattachement

Il faut le fichier 6 sur le projet de test et l'étape 9 relancée avec `--garder`. Compte demandeur : `ordinaire.alpisafe@exemple.test` (ou ton adresse `+ordinaire`).

- [ ] Administrateur, onglet « Demandes » : la demande du compte ordinaire est là, avec son adresse, le rôle voulu et le message. L'écran dit de vérifier le lien par le contact public officiel du refuge.
- [ ] Refuse-la avec un motif. Elle quitte la liste.
- [ ] Compte ordinaire, espace gardien : « Mes demandes » montre le refus et le motif. L'écran dit qu'aucun e-mail n'est envoyé.
- [ ] Le formulaire de demande est ouvert, puisqu'aucun refuge n'est rattaché. La recherche s'utilise au pouce, le clavier ne cache pas le bouton d'envoi.

Ce qui suit demande un refuge du catalogue (voir la décision en fin de page) : sans elle, passe.

- [ ] Compte ordinaire : envoie une demande avec un message. Elle paraît en attente dans « Mes demandes ».
- [ ] Renvoie une demande pour le même refuge. Elle est refusée : une seule en attente.
- [ ] Annule-la. L'état passe à annulée.
- [ ] Envoie-la de nouveau. En administrateur, accepte-la sans publication directe. Le compte ordinaire voit le refuge dans « Mes refuges », et ce qu'il déclare attend une validation.
- [ ] Retire ensuite l'habilitation. `npm run essai-supabase:menage` ne touche pas ce refuge : la remise à zéro l'efface.

## Espace gardien (`/fr/refuges/gardien`)

Déconnecte-toi, puis connecte-toi avec le compte gardien.

- [ ] « Mes refuges » ouvre le refuge fictif. L'eau et le matelas sont déclarés.
- [ ] Touche « Refuge fermé ». Tu dois voir « Déclaré : Refuge fermé. »
- [ ] Sur cette valeur, touche « Retirer ». Une confirmation doit apparaître à la place, et un double toucher ne doit rien retirer. Puis « Retirer cette annonce ».
- [ ] « Gardiennage », « Avec des dates » : les deux cases ouvrent le sélecteur de date du téléphone. Choisis des dates à venir, enregistre. La période doit paraître sous « À venir ».
- [ ] « Restriction », « Ajouter » : écris un texte de cinq ou six lignes. Il reste lisible en entier une fois enregistré.
- [ ] Pendant la saisie, le clavier ne doit pas rendre « Enregistrer » inatteignable.
- [ ] « Eau et services » et « Places » sont repliés, s'ouvrent au toucher, et leur ligne dit ce qui est déclaré.
- [ ] Coupe le Wi-Fi et les données (mode avion), puis touche une valeur. Tu dois voir « La base n’a pas répondu », et aucune réussite annoncée.
- [ ] Rétablis le Wi-Fi, « Réessayer ». Les déclarations reviennent. Vérifie si la valeur touchée hors réseau est enregistrée.

## Autres rôles

- [ ] Compte gestionnaire : « Choisis un refuge » propose les deux refuges fictifs. Ouvre l'un, reviens avec « Tous mes refuges », ouvre l'autre.
- [ ] Compte contributeur : envoie une valeur avec « Envoyer à AlpiSafe ». Elle paraît « En attente de validation ».

## Confort, sur l'espace gardien et l'administration

- [ ] Thème sombre (bouton en haut de page) : textes, boutons et avertissements lisibles.
- [ ] Téléphone tourné à l'horizontale : rien de coupé, pas de défilement de côté.
- [ ] Texte agrandi au maximum (réglages du navigateur ou du téléphone) : rien ne se chevauche.
- [ ] Deux minutes avec VoiceOver (iPhone) ou TalkBack (Android) : chaque bouton dit son action, et le message après un envoi est lu.

## Retrait, pour finir

- [ ] Reconnecte-toi en administrateur, onglet « Habilitations ». Sur celle du gardien : « Retirer l’habilitation », coche « Retirer aussi ses déclarations publiées », « Confirmer le retrait ».
- [ ] Reconnecte-toi en gardien : « Aucun refuge n’est rattaché à ce compte. »
- [ ] Sur l'ordinateur, **Claude** : `npm run essai-supabase:menage`.

Non essayable ici, sans HTTPS : mode hors ligne du site et géolocalisation.

## Une décision qui t'appartient : un refuge du catalogue

Elle n'est pas prise par défaut. Avec UN refuge du catalogue et des déclarations inventées, tu pourrais voir sur téléphone l'octroi d'une habilitation, l'envoi d'une demande de rattachement et le bloc « Déclaré par le refuge ». Contrepartie : un vrai refuge porte alors, dans ta base de test, des informations fausses. Sur le site, elles ne se voient que depuis ton serveur local, sur ton réseau. N'en fais aucune capture à partager.

Si tu le décides :

- [ ] En administrateur, « Habilitations » : cherche le refuge, accorde « Gardien » au compte gardien avec « Vérifier avant d’accorder », puis « Accorder ».
- [ ] En gardien, déclare une valeur. La fiche (`/fr/refuges`, puis ce refuge) montre « Déclaré par le refuge » avec le rôle et la date, sans adresse ni nom. Déconnecté aussi.
- [ ] Retire ensuite l'habilitation, déclarations comprises (section « Retrait »). `npm run essai-supabase:menage` ne touche pas ce refuge. La remise à zéro, elle, l'efface.

## Noté ici ce qui ne va pas

| Écran | Ce que tu as fait | Ce que tu as vu |
|---|---|---|
| | | |
| | | |
| | | |
