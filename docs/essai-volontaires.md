# Essai avec les volontaires : ce que tu as à faire

La page de missions est `/fr/essai`. Tout ce qui suit est à faire par toi : aucune adresse de volontaire n'entre dans ce dépôt, qui est public, ni dans une session.

## 1. Ouvrir l'accès

Aujourd'hui tout le site demande une connexion Vercel. Deux façons d'ouvrir, gratuites (documentation Vercel lue le 30/12/2026) :

| | Lien de partage (conseillé pour l'essai) | Protection « Standard » |
|---|---|---|
| Qui entre | Ceux qui ont le lien | Tout le monde, avec l'adresse normale |
| Où | Dans Vercel, bouton « Share » du déploiement de production | Projet, Settings, Deployment Protection : passer de « All Deployments » à « Standard Protection » |
| Limite | Un seul lien par compte gratuit | Le site devient public ; il reste fermé aux moteurs de recherche tant que `NEXT_PUBLIC_ALLOW_INDEXING` n'est pas posée |
| Pour refermer | Supprimer le lien | Remettre « All Deployments » |

La documentation ne dit ni combien de personnes peuvent utiliser le lien, ni s'il expire, ni s'il continue de marcher après une nouvelle mise en ligne. Donc, avant d'envoyer :

1. ouvre le lien dans une fenêtre de navigation privée, puis va sur `/fr/essai` ;
2. recommence après la mise en ligne suivante ;
3. recommence sur ton téléphone.

S'il ne tient pas, utilise la protection « Standard ». Le lien est un secret : jamais dans le dépôt ni dans une session.

Avec le lien de partage, le programme donné à un proche qui n'a pas ce lien tombe sur la connexion Vercel. Le texte à copier, lui, marche.

**À savoir avant d'inviter** : les mentions légales sont encore marquées provisoires et les brouillons de confidentialité n'ont pas été relus par un juriste ; `launch-plan.md` en faisait un préalable. Les consignes de secours n'ont pas encore été relues par une personne formée. Inviter quand même est ton choix.

## 2. Envoyer l'invitation

Commence par deux ou trois personnes, corrige ce qui bloque, puis écris aux autres. **Mets les adresses en copie cachée (Cci)** : sinon chacun voit celles des autres.

> **Objet** : AlpiSafe : tu voulais essayer, c'est prêt
>
> Bonjour,
>
> En décembre, tu as répondu au questionnaire sur la préparation des sorties en montagne et laissé ton adresse pour essayer une première version. La voici : [lien vers la page de missions]
>
> Tu choisis une mission proche de ta pratique, tu y passes un quart d'heure chez toi, et tu me dis où ça coince. Le message de réponse est déjà préparé. Aucun compte à créer.
>
> C'est un prototype : ne t'en sers pas pour décider d'une vraie sortie.
>
> Si tu peux, réponds avant le [date]. Merci de ne pas faire circuler le lien.
>
> Ton adresse ne me sert qu'à cet essai. Si tu ne veux plus en être, réponds « stop » et je l'efface.
>
> Merci,
> [prénom]

Les deux dernières promesses t'engagent : efface l'adresse de ceux qui répondent « stop », et toutes les adresses quand l'essai est fini.

## 3. Lire les retours

- Recopie chaque retour dans la grille de `plan-de-tests-par-profil.md`, sous T1, T2, etc., sans nom ni adresse. Tu peux ensuite la donner à une session.
- **Un testeur a cru que le site lui disait de partir, ou qu'il n'y avait pas de danger** : c'est un défaut bloquant, à corriger avant d'inviter d'autres personnes.
- **Une donnée fausse qui peut tromper en montagne** : corrigée sous 48 heures, sinon la fonction est coupée (`launch-plan.md`).
- Le partage de position en direct n'est pas dans l'essai : il demande les comptes, éteints en ligne.
