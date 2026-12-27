# Ton projet Supabase de test

Supabase est le service qui garde les comptes et la base de données d'AlpiSafe. Tu vas créer un second projet, gratuit, séparé de celui du site. On y essaie le réseau gardiens de « Refuges & Abris » (conception : [refuges-gardiens](superpowers/specs/2026-12-27-refuges-gardiens-design.md)).

Dans chaque étape, **Toi** désigne tes gestes, et **Claude** ce qu'une session Claude lance sur ton ordinateur à ta demande. Les libellés en anglais sont ceux de l'écran d'après la documentation de Supabase, lue le 27/12/2026. Un écran peut avoir changé depuis : si tu ne trouves pas un bouton, dis à Claude ce que tu vois.

## 1. Ce qu'il ne faut jamais y mettre

- Aucune donnée réelle : pas de compte d'un proche ou d'un gardien, pas de sortie, pas de position. Seule exception, facultative : ta propre adresse (étapes 8 et 11).
- Aucune clé secrète copiée où que ce soit. La clé secrète (`sb_secret_…`, ou l'ancienne `service_role`) donne tous les droits sur la base. Ces essais n'en ont pas besoin.
- Aucune clé ni aucun mot de passe dans la conversation avec Claude.

## 2. Créer le projet

L'offre gratuite donne deux projets actifs, comptés par personne ([facturation](https://supabase.com/docs/guides/platform/billing-on-supabase), lu le 27/12/2026). Le projet du site en est déjà un. Si tu en as deux autres actifs, arrête-toi et demande à Claude. Ne mets jamais en pause le projet du site.

1. **Toi** : ouvre `supabase.com/dashboard` et demande un nouveau projet (« New project »). Tu dois voir un formulaire.
2. **Toi** : donne un nom qui contient « test », par exemple `alpisafe-test`, et choisis l'offre **Free**.
3. **Toi** : invente le mot de passe de la base de données demandé par le formulaire, et range-le dans ton gestionnaire de mots de passe. Il ne sert à aucune étape d'ici.
4. **Toi** : choisis la région **West EU (Paris), `eu-west-3`**, pas la région générale « Europe », qui peut te placer à Londres ou Zurich, hors de l'Union ([régions](https://supabase.com/docs/guides/platform/regions), lu le 27/12/2026). La région ne se change plus ensuite.
5. **Toi** : valide. Tu dois arriver sur la page du projet. Les libellés exacts de ce formulaire ne figurent pas dans les pages lues.

Un projet gratuit peu utilisé pendant une semaine est mis en pause. Pour le relancer : ouvre-le et clique **Resume project** (possible pendant un an) ([pause](https://supabase.com/docs/guides/platform/free-project-pausing), lu le 27/12/2026).

**Avant chaque geste qui suit, vérifie que le nom du projet affiché est celui du test.**

## 3. Régler la connexion (menu Authentication)

1. **Toi** : **Authentication > Sign In / Providers > Email**, désactive **Confirm email** et enregistre ([réglage](https://supabase.com/docs/guides/auth/general-configuration), lu le 27/12/2026). Tu dois voir l'interrupteur éteint. Ainsi les comptes fictifs se créent sans e-mail.
   **Ceci ne vaut que pour ce projet de test.** Sans confirmation, n'importe qui peut s'inscrire avec l'adresse d'un autre, par exemple celle d'un gardien ([essais](https://supabase.com/docs/guides/auth/testing-auth-flows), lu le 27/12/2026). Sur le projet du site, ce réglage reste activé.
2. **Toi** : au même endroit, mets la longueur minimale du mot de passe à **10** ([mots de passe](https://supabase.com/docs/guides/auth/password-security), lu le 27/12/2026). La doc ne donne pas le libellé exact du champ.
3. **Toi** : ne touche pas à **Enable CAPTCHA protection**, qui reste éteint ([captcha](https://supabase.com/docs/guides/auth/auth-captcha), lu le 27/12/2026). Allumé, il bloquerait les essais.
4. **Toi** : **Authentication > URL Configuration**. Mets `http://localhost:3000` dans **Site URL** (`localhost` veut dire « cet ordinateur »).
5. **Claude** : demande-lui « donne-moi l'adresse de mon ordinateur sur le réseau local ». Il répond quelque chose comme `192.168.1.20`.
6. **Toi** : ajoute dans **Redirect URLs** ces deux lignes, la seconde avec ton adresse écrite en entier : `http://localhost:3000/**` et `http://192.168.1.20:3000/**` ([adresses de retour](https://supabase.com/docs/guides/auth/redirect-urls), lu le 27/12/2026). Ces adresses ne servent qu'aux liens reçus par e-mail. Pour une adresse chiffrée comme la seconde, la doc ne dit rien : non vérifié.

## 4. Construire la base : cinq fichiers, dans l'ordre

Une « migration » est un fichier qui crée des tables et des règles. L'éditeur SQL (**SQL Editor**) est la page du tableau de bord où on colle ce texte.

Les cinq fichiers de `supabase/migrations/`, dans cet ordre exact :

1. `20261217000000_sorties.sql`
2. `20261217010000_supprimer_mon_compte.sql`
3. `20261217020000_suppression_mot_de_passe_recent.sql`
4. `20261218000000_partage_en_direct.sql`
5. `20261227000000_refuges_gardiens.sql`

Pour chacun, un par un :

1. **Claude** : « copie le fichier 1 dans le presse-papiers ».
2. **Toi** : **SQL Editor**, nouvelle requête vide, colle, clique **Run**. Tu dois voir un message de réussite et aucune erreur. Si une fenêtre te demande de confirmer une requête qui efface ou retire quelque chose, confirme : projet de test seulement (fenêtre non vérifiée).
3. En cas d'erreur, ne passe pas au fichier suivant. Copie le message d'erreur à Claude.

**Piège** : le fichier 3 ajoute la demande de mot de passe récent avant de supprimer un compte. Rejouer le fichier 2 après lui retire ce contrôle. Si tu rejoues le 2, rejoue le 3 juste après.

**Si `pg_cron` est refusé** (fichier 4). `pg_cron` lance une tâche à heure fixe, ici l'effacement des partages expirés.

1. **Toi** : **Integrations > Cron**, active l'extension `pg_cron` ([Cron](https://supabase.com/docs/guides/cron/install), lu le 27/12/2026), puis rejoue le fichier 4 en entier.
2. S'il est encore refusé, **Claude** copie le fichier 4 sans son dernier bloc (à partir de la ligne `-- Purge horaire.`). Le contrôle de l'étape 5 signalera la purge absente : c'est alors attendu.

## 5. Contrôler

1. **Claude** : « copie `supabase/essais/controle-apres-migration.sql` ».
2. **Toi** : colle-le dans le **SQL Editor** et clique **Run**. Ce fichier lit seulement, il ne change rien.
3. Lis d'abord la dernière ligne, **Bilan**. Tu veux voir `0 à corriger, 0 à regarder`.

| Colonne `resultat` | Que faire |
|---|---|
| `OK` | Rien |
| `À CORRIGER` (en tête du tableau) | Rejoue les cinq fichiers dans l'ordre, puis ce contrôle. Si la ligne reste, envoie-la à Claude |
| `À REGARDER` | Envoie la ligne à Claude. Supabase peut avoir ajouté un objet de son côté |

## 6. Marquer le projet de test

La marque est ce qui permet aux essais et à la remise à zéro de s'exécuter. **Ne la pose jamais sur le projet du site.**

1. **Claude** : « copie `supabase/essais/marquer-projet-de-test.sql` ».
2. **Toi** : vérifie le nom du projet, colle, **Run**. Aucune erreur attendue.

## 7. Remplir le fichier des essais

1. **Claude** : « crée `.env.supabase-test` à partir de `.env.supabase-test.example` et ouvre-le ». Claude ne le relit jamais ensuite.
2. **Toi** : remplis les quatre lignes, sans guillemets, puis enregistre.

| Ligne | Ce que tu y mets |
|---|---|
| `ALPISAFE_TEST_SUPABASE_URL` | L'adresse du projet, `https://…supabase.co`, sans rien après. Bouton **Connect** du projet |
| `ALPISAFE_TEST_PROJET` | La « référence » : la partie avant `.supabase.co`, retapée à la main. C'est ta déclaration que ce projet est le bon |
| `ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY` | La clé **publique**, qui commence par `sb_publishable_`. **Settings > API Keys** ([clés](https://supabase.com/docs/guides/getting-started/api-keys), lu le 27/12/2026) |
| `ALPISAFE_TEST_MOT_DE_PASSE` | Un mot de passe inventé pour les comptes fictifs, 10 caractères au moins, jamais un des tiens |

Ne copie jamais la clé marquée **Secret**. S'il n'y a pas de clé `sb_publishable_`, crée-la sur la même page.

## 8. Créer les comptes fictifs

1. **Claude** : `npm run essai-supabase:comptes`. Tu dois voir « Comptes fictifs prêts » (six rôles), puis une ligne qui commence par `insert into public.refuge_administrateurs`.
2. **Toi** : colle cette ligne dans le **SQL Editor** et clique **Run**. Le premier administrateur est ajouté.

Si la commande s'arrête, son message dit quoi faire. Les deux cas probables :

- **Confirm email resté activé** : refais l'étape 3, supprime les comptes non confirmés (**Authentication > Users**), relance.
- **Adresses `…@exemple.test` refusées** : soit tu ajoutes une ligne `ALPISAFE_TEST_ADRESSES=` avec une adresse à toi (le script en tire `nom+rôle@domaine`), soit tu crées les six comptes toi-même dans **Authentication > Users > Add user**, avec la case **Auto confirm user** cochée. Cette case est connue par le [code du tableau de bord](https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/CreateUserModal.tsx), pas par la doc (lu le 27/12/2026). Les adresses à utiliser sont décrites dans `.env.supabase-test.example`.

## 9. Lancer les essais

1. **Claude** : `npm run essai-supabase`.
2. Lis le compte rendu : une ligne `Réussi` ou `Raté` par essai, puis le ménage, puis `Bilan : … réussis, … ratés`. Les essais emploient deux refuges inventés.
3. S'il y a un `Raté`, demande à Claude d'expliquer la ligne. Si le message parle de `refuge_frequence`, la limite de 60 écritures par heure est atteinte : attends une heure, ou fais la remise à zéro (étape 12).

## 10. Voir le site en local, sur ce projet

`.env.local` est le fichier de réglages du site sur ton ordinateur. Toi seul le remplis.

1. **Toi** : ouvre ou crée `.env.local` à la racine du projet (demande à Claude où). S'il contient déjà des lignes Supabase, celles du vrai projet, mets un `#` devant pour les garder de côté.
2. **Toi** : ajoute, avec les noms exacts de `.env.example` :

```
NEXT_PUBLIC_ACCOUNTS_ENABLED=true
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_REFUGES_GARDIENS=true
```

L'adresse et la clé publique sont celles de l'étape 7. **Ces interrupteurs s'allument en local seulement. Ne les ajoute jamais dans Vercel**, qui héberge le site en ligne.

3. **Claude** : `npm run build && npm run start`. Le site répond sur `http://localhost:3000`, et sur `http://192.168.1.20:3000` (ton adresse) depuis un téléphone du même Wi-Fi. Après tout changement dans `.env.local`, il faut relancer cette commande.
4. **Toi** : connecte-toi avec `administrateur.alpisafe@exemple.test` (ou ton adresse `+administrateur`) et le mot de passe de l'étape 7. La page `/fr/refuges/administration` doit s'afficher.
5. Pour le téléphone : [liste à cocher](supabase-essai-telephone.md).

Ce qui a été vu le 27/12/2026, sur l'ordinateur seul, avec une fausse adresse Supabase : `next start` écoute sur le réseau sans option d'hôte ; les pages Compte, Mes refuges, Administration, Refuges et une fiche répondent par l'adresse réseau, dans un Chromium qui imite un Pixel 7. Sans HTTPS, le navigateur coupe le mode hors ligne (service worker) et la géolocalisation : ne les juge pas là. L'accès depuis un vrai téléphone et le pare-feu du Mac ne sont pas vérifiés. La commande `npm run dev` n'a pas été essayée depuis le réseau (la doc de Next.js dit qu'elle bloque les autres adresses sans réglage `allowedDevOrigins`).

## 11. Facultatif : essayer les vrais e-mails

Sur l'**ordinateur** seulement. Sur le téléphone, le lien reçu renvoie vers `localhost`, donc nulle part (vu le 27/12/2026 sur la page de retour).

Le service d'e-mail fourni envoie **2 messages par heure**, et seulement aux membres de ton organisation Supabase (onglet **Team**) ([e-mails](https://supabase.com/docs/guides/auth/auth-smtp), lu le 27/12/2026). Aucune adresse de tiers, aucun service d'envoi (SMTP) payant.

1. **Toi** : réactive **Confirm email**.
2. **Toi** : sur `http://localhost:3000/fr/compte`, crée un compte avec ta propre adresse. Tu dois voir « Regarde ta boîte mail ».
3. **Toi** : ouvre le lien dans le même navigateur. Tu dois arriver connecté sur la page Compte. Sinon, note le message.
4. **Toi** : essaie « Mot de passe oublié ? » si tu veux.
5. **Toi** : supprime ce compte (« Supprimer mon compte »), puis désactive de nouveau **Confirm email** si tu relances les essais.

## 12. Remise à zéro

1. **Claude** : `npm run essai-supabase:menage` retire les habilitations et déclarations d'essai. Avec `npm run essai-supabase:menage -- --supprimer-les-comptes`, les six comptes partent aussi.
2. Le journal et les déclarations retirées restent. Pour tout vider : **Claude** copie `supabase/essais/remise-a-zero.sql`, **toi** vérifie le nom du projet, colle et clique **Run**. Sans la marque, il refuse et n'efface rien. Il retire aussi l'administrateur : recolle la ligne de l'étape 8 avant de nouveaux essais.

## 13. À la fin

1. **Toi** : mets le projet en pause (**Settings > General > Project availability > Pause Project**) ou supprime-le pour de bon (**Settings > General > Delete project**, sans retour possible) ([suppression](https://supabase.com/docs/guides/platform/delete-project), lu le 27/12/2026). Vérifie le nom deux fois.
2. **Toi** : retire les quatre lignes de `.env.local`, ou remets tes anciennes lignes. Supprime `.env.supabase-test` si le projet n'existe plus.

## Ce que ces essais ne prouvent pas

- Que le projet du site se comporte pareil : ses réglages, ses données et son historique diffèrent.
- La tenue sous beaucoup de personnes en même temps. Deux envois lancés ensemble ne prouvent pas qu'ils se sont croisés dans la base.
- Le CAPTCHA, un vrai service d'envoi d'e-mails, les sauvegardes, la pause d'un projet.
- La purge horaire des partages : le contrôle voit qu'elle est prévue, pas qu'elle tourne.
- Le site en ligne, en HTTPS : hors ligne et géolocalisation.
- Que les gardiens comprennent les écrans. Il faudra les essayer avec eux.
- Les migrations sont collées à la main : Supabase ne les note pas dans son historique ([migrations](https://supabase.com/docs/guides/deployment/database-migrations), lu le 27/12/2026).
