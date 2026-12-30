# Page « Comment c'est fait » (lot 45)

Conception du 29/12/2026. Lot demandé par la personne le même jour.

## Pourquoi

« Informations peu fiables » est le frein cité par 34 % des répondants, et le premier frein de ceux qui hésitent à utiliser le site. `/fr/sources` dit d'où vient chaque donnée. Aucune page ne dit comment un chiffre est calculé, ce que le site refuse de faire, ce qui a été corrigé, ni où signaler une erreur.

## Choix de la personne (29/12/2026)

- **IA, sécurité et sources** (remplace la ligne unique prévue d'abord), mot pour mot :

  > AlpiSafe est créé par un particulier, avec des outils d’IA. Il ne néglige en aucun cas la sécurité ni les sources des informations :
  > - chaque donnée reprise d’un service indique d’où elle vient, et sa date quand le service la donne avec elle ;
  > - une donnée qui manque est dite manquante, jamais remplacée par une supposition ;
  > - le site ne donne ni feu vert ni note de risque.
  > Cela ne garantit pas qu’une information ou un calcul soit juste : le service officiel fait foi, et AlpiSafe ne remplace ni l’expérience ni un guide.
- **Signalement** : courriel prérempli vers l'adresse déjà publiée dans les mentions légales.
- **Délai** : aucun promis. « Une seule personne lit ces messages, sans délai garanti. »

## La page

Adresse : `/fr/comment-c-est-fait`. Titre : « Comment c'est fait ». Mise en page `TextPage`, sans composant client.

1. **Qui le fait** : le texte ci-dessus, liens vers les mentions légales, `/fr/sources` et `/fr/securite`. Rien d'autre sur l'éditeur.
2. **Ce qu'AlpiSafe calcule** : un bloc court par calcul, avec la règle, les chiffres et la limite principale. Horaire, dénivelé, pentes et orientations, bulletin face à la trace, repère de gel, météo par altitude. Chaque chiffre est lu dans le code ; quand une constante est exportée, la page l'importe, pour ne pas mentir si elle change.
3. **Ce qu'il reprend des autres** : bulletins, vigilances, mesures. Le titre ne dit pas « sans y toucher » : certaines valeurs sont converties, arrondies ou traduites. Lien vers `/fr/sources`.
4. **Ce qu'il ne fait jamais** : aucun classement ; une absence d'information n'est pas une absence de danger. Courte, pour ne pas répéter la section 1.
5. **Corrections** : liste datée, de la plus récente à la plus ancienne, tenue à la main dans un fichier de données. Seulement des erreurs réelles, visibles pour un utilisateur, retrouvées dans l'historique de `main`. Chaque ligne : date, ce qui était faux, ce que le site fait maintenant.
6. **Signaler une erreur** : lien `mailto:` avec objet et corps préremplis (page, ce qui est faux, ce que dit la source, date vue). Dire que le message part de la messagerie de la personne, que le site ne voit ni le message ni son adresse, qu'une seule personne lit, sans délai garanti, et que ce n'est pas un canal de secours : 112.

## Ce qui n'est pas fait

- « Signaler une erreur » sous chaque bloc : `/fr/hors-ligne`, `/fr/carte/outils` et `/fr/preparer` sont à moins de 6 Ko de leur plafond de JavaScript. Le lien du pied de page suffit pour commencer.
- Aucun formulaire, rien sur un serveur.

## Liens

Pied de page (« À propos », `prefetch={false}`), « Aller à », `/fr/sources` et `/fr/securite`, sitemap. L'adresse de contact sort de la page des mentions légales vers une constante commune.
