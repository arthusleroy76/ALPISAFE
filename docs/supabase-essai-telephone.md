# Essai sur un vrai téléphone : réseau gardiens

Avant : suis le [guide du projet de test](supabase-projet-de-test.md) jusqu'à l'étape 10. Le téléphone est sur le même Wi-Fi que l'ordinateur, qui reste allumé avec le site lancé.

Comptes : `administrateur.alpisafe@exemple.test` et `gardien.alpisafe@exemple.test` (ou ton adresse `+rôle`), avec le mot de passe des essais. Tout ce que tu déclares est inventé. L'écran ne propose que les refuges du catalogue : choisis-en un, il ne change que dans ta base de test.

Téléphone : ________ Système : ________ Navigateur et version : ________ Date : ________

Au moins un iPhone (Safari) ou un Android (Chrome).

## Accès et connexion

- [ ] Ouvre `http://<adresse de ton ordinateur>:3000/fr/compte`. Tu dois voir la page Compte. Sinon : même Wi-Fi ? le Mac a-t-il demandé d'autoriser les connexions entrantes ?
- [ ] Onglet « Se connecter », compte administrateur. Tu dois voir « Connecté avec … » et « Mes refuges ».
- [ ] Ferme le navigateur, rouvre la page. Tu dois rester connecté.

## Administration (`/fr/refuges/administration`)

- [ ] Onglet « Habilitations » : cherche un refuge par son nom. La liste doit se lire et se toucher du pouce.
- [ ] Accorde le rôle « Gardien » au compte gardien sur ce refuge : « Vérifier avant d’accorder », puis « Accorder ». Tu dois voir « Habilitation accordée ».
- [ ] Note le nom du refuge : ________
- [ ] Les quatre onglets tiennent dans l'écran ou se font défiler.

## Espace gardien (`/fr/refuges/gardien`)

Déconnecte-toi, puis connecte-toi avec le compte gardien.

- [ ] « Mes refuges » ouvre ton refuge (ou te le fait choisir).
- [ ] Touche « Refuge fermé ». Tu dois voir « Déclaré : Refuge fermé. »
- [ ] Sur cette valeur, touche « Retirer ». Une confirmation doit apparaître à la place, et un double toucher ne doit rien retirer. Puis « Retirer cette annonce ».
- [ ] « Gardiennage », « Avec des dates » : les deux cases ouvrent le sélecteur de date du téléphone. Choisis des dates à venir, enregistre. La période doit paraître sous « À venir ».
- [ ] « Restriction », « Ajouter » : écris un texte de cinq ou six lignes. Il reste lisible en entier une fois enregistré.
- [ ] Pendant la saisie, le clavier ne doit pas rendre « Enregistrer » inatteignable.
- [ ] « Eau et services » et « Places » sont repliés, s'ouvrent au toucher, et leur ligne dit ce qui est déclaré.
- [ ] Coupe le Wi-Fi et les données (mode avion), puis touche une valeur. Tu dois voir « La base n’a pas répondu », et aucune réussite annoncée.
- [ ] Rétablis le Wi-Fi, « Réessayer ». Les déclarations reviennent. Vérifie si la valeur touchée hors réseau est enregistrée.

## Fiche publique (`/fr/refuges`, puis la fiche du refuge)

- [ ] Le bloc « Déclaré par le refuge » montre tes déclarations, avec le rôle et la date, sans adresse ni nom.
- [ ] La période future est sous « À venir ».
- [ ] Déconnecté, la fiche montre le même bloc.
- [ ] En mode avion, ferme puis rouvre la fiche. Elle ne doit pas affirmer que rien n’est déclaré. Note ce que tu vois.
- [ ] Wi-Fi rétabli, « Réessayer » ou recharge : le bloc revient.

## Confort, sur l'espace gardien et la fiche

- [ ] Thème sombre (bouton en haut de page) : textes, boutons et avertissements lisibles.
- [ ] Téléphone tourné à l'horizontale : rien de coupé, pas de défilement de côté.
- [ ] Texte agrandi au maximum (réglages du navigateur ou du téléphone) : rien ne se chevauche.
- [ ] Deux minutes avec VoiceOver (iPhone) ou TalkBack (Android) : chaque bouton dit son action, et le message après un envoi est lu.

## Retrait, pour finir

- [ ] Reconnecte-toi en administrateur, onglet « Habilitations », « Retirer l’habilitation », coche le retrait des déclarations, « Confirmer le retrait ».
- [ ] Reconnecte-toi en gardien : « Aucun refuge n’est rattaché à ce compte. »
- [ ] La fiche dit que le refuge n’a rien déclaré.

Non essayable ici, sans HTTPS : mode hors ligne du site et géolocalisation.

## Noté ici ce qui ne va pas

| Écran | Ce que tu as fait | Ce que tu as vu |
|---|---|---|
| | | |
| | | |
| | | |
