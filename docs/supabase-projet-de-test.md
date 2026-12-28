# Ton projet Supabase de test

Supabase est le service qui garde les comptes et la base de données d'AlpiSafe. Tu vas créer un second projet, gratuit, séparé de celui du site. On y essaie le réseau gardiens de « Refuges & Abris » (conception : [refuges-gardiens](superpowers/specs/2026-12-27-refuges-gardiens-design.md)).

Dans chaque étape, **Toi** désigne tes gestes, et **Claude** ce qu'une session Claude lance sur ton ordinateur à ta demande. Les libellés en anglais sont ceux de l'écran d'après la documentation de Supabase, lue le 27/12/2026. Un écran peut avoir changé depuis : si tu ne trouves pas un bouton, dis à Claude ce que tu vois.

## 1. Ce qu'il ne faut jamais y mettre

- Aucune donnée réelle : pas de compte d'un proche ou d'un gardien, pas de sortie, pas de position. Seule exception, facultative : ta propre adresse (étapes 8 et 11).
- Aucune clé secrète copiée où que ce soit. La clé secrète (`sb_secret_…`, ou l'ancienne `service_role`) donne tous les droits sur la base. Ces essais n'en ont pas besoin.
- Aucune clé ni aucun mot de passe dans la conversation avec Claude.
- Claude ne lit ni `.env.local` ni `.env.supabase-test`. Il les crée et les ouvre, toi seul les remplis.

## 2. Créer le projet

L'offre gratuite donne deux projets actifs, comptés par personne ([facturation](https://supabase.com/docs/guides/platform/billing-on-supabase), lu le 27/12/2026). Le projet du site en est déjà un. Si tu as déjà un autre projet actif en plus du site, arrête-toi et demande à Claude. Ne mets jamais en pause le projet du site.

1. **Toi** : ouvre `supabase.com/dashboard` et demande un nouveau projet (« New project »). Tu dois voir un formulaire.
2. **Toi** : choisis une organisation dont l'offre est **Free** (l'offre se règle par organisation, pas par projet). Donne un nom qui contient « test », par exemple `alpisafe-test`. Si l'écran affiche un prix, ne valide pas et demande à Claude.
3. **Toi** : invente le mot de passe de la base de données demandé par le formulaire, et range-le dans ton gestionnaire de mots de passe. Il ne sert à aucune étape d'ici.
4. **Toi** : choisis la région **West EU (Paris), `eu-west-3`**, pas la région générale « Europe », qui peut te placer à Londres ou Zurich, hors de l'Union ([régions](https://supabase.com/docs/guides/platform/regions), lu le 27/12/2026). La région ne se change plus ensuite.
5. **Toi** : si le formulaire propose de couper l'API de données (« Data API »), laisse-la activée. Les essais et le site passent par elle, avec le schéma `public` exposé, ce qui est le réglage par défaut ([sécuriser l'API](https://supabase.com/docs/guides/api/securing-your-api), lu le 27/12/2026). Pour vérifier ensuite : **Integrations > Data API**, puis **Exposed schemas**.
6. **Toi** : valide. Tu dois arriver sur la page du projet. Les libellés exacts de ce formulaire ne figurent pas dans les pages lues.

Un projet gratuit peu utilisé pendant une semaine est mis en pause. Pour le relancer : ouvre-le et clique **Resume project** (possible pendant un an) ([pause](https://supabase.com/docs/guides/platform/free-project-pausing), lu le 27/12/2026).

**Avant chaque geste qui suit, vérifie que le nom du projet affiché est celui du test.**

## 3. Régler la connexion (menu Authentication)

1. **Toi** : **Authentication > Sign In / Providers > Email**, désactive **Confirm email** et enregistre ([réglage](https://supabase.com/docs/guides/auth/general-configuration), lu le 27/12/2026). Tu dois voir l'interrupteur éteint. Ainsi les comptes fictifs se créent sans e-mail.
   **Ceci ne vaut que pour ce projet de test.** Sans confirmation, n'importe qui peut s'inscrire avec l'adresse d'un autre, par exemple celle d'un gardien ([essais](https://supabase.com/docs/guides/auth/testing-auth-flows), lu le 27/12/2026). Sur le projet du site, ce réglage reste activé.
2. **Toi** : au même endroit, mets la longueur minimale du mot de passe à **10** ([mots de passe](https://supabase.com/docs/guides/auth/password-security), lu le 27/12/2026). La doc ne donne pas le libellé exact du champ.
3. **Toi** : ne touche pas à **Enable CAPTCHA protection**, qui reste éteint ([captcha](https://supabase.com/docs/guides/auth/auth-captcha), lu le 27/12/2026). Allumé, il bloquerait les essais.
4. **Toi** : **Authentication > URL Configuration**. Mets `http://localhost:3000` dans **Site URL** (`localhost` veut dire « cet ordinateur »), et ajoute `http://localhost:3000/**` dans **Redirect URLs** ([adresses de retour](https://supabase.com/docs/guides/auth/redirect-urls), lu le 27/12/2026). Ces adresses ne servent qu'aux liens reçus par e-mail (étape 11).

## 4. Construire la base : six fichiers, dans l'ordre

Une « migration » est un fichier qui crée des tables et des règles. L'éditeur SQL (**SQL Editor**) est la page du tableau de bord où on colle ce texte.

Les six fichiers de `supabase/migrations/`, dans cet ordre exact :

1. `20261217000000_sorties.sql`
2. `20261217010000_supprimer_mon_compte.sql`
3. `20261217020000_suppression_mot_de_passe_recent.sql`
4. `20261218000000_partage_en_direct.sql`
5. `20261227000000_refuges_gardiens.sql`
6. `20261228000000_refuges_demandes.sql` (demandes de rattachement, après le 5)

Pour chacun, un par un :

1. **Claude** : « copie le fichier 1 dans le presse-papiers ».
2. **Toi** : **SQL Editor**, nouvelle requête vide, colle, clique **Run**. Tu dois voir un message de réussite et aucune erreur. Si une fenêtre te demande de confirmer une requête qui efface ou retire quelque chose, confirme : projet de test seulement (fenêtre non vérifiée).
3. En cas d'erreur, ne passe pas au fichier suivant. Copie le message d'erreur à Claude.

**Piège** : le fichier 3 ajoute la demande de mot de passe récent avant de supprimer un compte. Rejouer le fichier 2 après lui retire ce contrôle. Si tu rejoues le 2, rejoue le 3 juste après.

**Si `pg_cron` est refusé** (fichier 4). `pg_cron` lance une tâche à heure fixe, ici l'effacement des partages expirés.

1. **Toi** : **Integrations > Cron**, active l'extension `pg_cron` ([Cron](https://supabase.com/docs/guides/cron/install), lu le 27/12/2026), puis rejoue le fichier 4 en entier.
2. S'il est encore refusé, **Claude** copie le fichier 4 sans son dernier bloc (à partir de la ligne `-- Purge horaire.`). Le contrôle de l'étape 5 signalera la purge absente : c'est alors attendu.

## 5. Contrôler

Ce contrôle et les essais ont tourné une fois contre un vrai projet Supabase, le 27/12/2026, sans rien à corriger ([résultats](#premier-essai-le-27122026)). Avant, seulement dans PGlite, un PostgreSQL 19 embarqué dans le dépôt. Sur un nouveau projet, un écart reste possible.

1. **Claude** : « copie `supabase/essais/controle-apres-migration.sql` ».
2. **Toi** : colle-le dans le **SQL Editor** et clique **Run**. Ce fichier lit seulement, il ne change rien.
3. Lis d'abord la ligne **Bilan**. Tu veux voir `0 à corriger, 0 à regarder`.

| Ce que tu vois | Que faire |
|---|---|
| `OK` | Rien |
| `À CORRIGER` sur une ligne `Table … : colonnes`, `contraintes`, `index` ou `politiques` | Sur un nouveau projet, l'écart peut venir de la version de PostgreSQL. Ne rejoue rien, ne supprime rien. Copie le tableau et montre-le à Claude |
| Autre `À CORRIGER` | Montre la ligne à Claude. S'il te le demande, rejoue les six fichiers dans l'ordre, puis ce contrôle |
| `À REGARDER` | Envoie la ligne à Claude. Supabase peut avoir ajouté un objet de son côté |

## 6. Marquer le projet de test

La marque est ce qui permet aux essais et à la remise à zéro de s'exécuter. **Ne la pose jamais sur le projet du site.**

1. **Claude** : « copie `supabase/essais/marquer-projet-de-test.sql` ».
2. **Toi** : vérifie le nom du projet, colle, **Run**. Aucune erreur attendue.

## 7. Remplir le fichier des essais

1. **Claude** : « crée `.env.supabase-test` à partir de `.env.supabase-test.example` et ouvre-le, sans le lire ».
2. **Toi** : remplis les quatre premières lignes **entre les guillemets droits déjà là**, sans les effacer, puis enregistre. Sans eux, tout ce qui suit un `#` est perdu. Dans le mot de passe, n'utilise ni guillemet droit (`"`) ni barre oblique inversée.

| Ligne | Ce que tu y mets |
|---|---|
| `ALPISAFE_TEST_SUPABASE_URL` | L'adresse du projet, `https://…supabase.co`, sans rien après. Bouton **Connect** du projet |
| `ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY` | La clé **publique** (« Publishable key »), qui commence par `sb_publishable_`, sans espace avant ni après. Toute autre forme est refusée, sauf l'ancienne clé `anon`. **Settings > API Keys** ([clés](https://supabase.com/docs/guides/getting-started/api-keys), lu le 27/12/2026) |
| `ALPISAFE_TEST_PROJET` | La « référence » : la partie avant `.supabase.co`, retapée à la main. C'est ta déclaration que ce projet est le bon |
| `ALPISAFE_TEST_MOT_DE_PASSE` | Un mot de passe inventé pour les comptes fictifs, 10 caractères au moins, jamais un des tiens |

Laisse `ALPISAFE_TEST_ADRESSES=""` vide pour l'instant. Ne copie jamais la clé marquée **Secret**. S'il n'y a pas de clé `sb_publishable_`, crée-la sur la même page.

## 8. Créer les comptes fictifs

1. **Claude** : `npm run essai-supabase:comptes`. Tu dois voir « Comptes fictifs prêts » (six rôles), puis une ligne qui commence par `insert into public.refuge_administrateurs`.
2. **Toi** : colle cette ligne dans le **SQL Editor** et clique **Run**. Le premier administrateur est ajouté.

Si la commande s'arrête, son message dit quoi faire :

| Message | Que faire |
|---|---|
| `Variable manquante : …` | Remplis la ligne nommée (étape 7) |
| `La marque du projet de test est absente` | Refais l'étape 6, sur le projet de test |
| `L'API de données est coupée…` | Étape 2, point 5 |
| `L'adresse du projet est injoignable` | Connexion, adresse, projet en pause |
| `La clé est refusée` | Recopie la clé publique |
| `« Confirm email » est resté activé` | Refais l'étape 3, supprime les comptes non confirmés (**Authentication > Users**), relance |
| `Supabase refuse les adresses fictives` | Voir ci-dessous |

**Adresses refusées**, première issue : remplis la ligne `ALPISAFE_TEST_ADRESSES=""` déjà présente en bas du fichier, entre les guillemets, avec une adresse à toi. Le script en tire `nom+rôle@domaine`.

Seconde issue : crée les six comptes dans **Authentication > Users > Add user**. Choisis la création d'un compte (fenêtre « Create a new user »), pas **Send invitation**, qui laisse le compte non confirmé. Garde la case **Auto confirm user?** cochée et tape le mot de passe de l'étape 7. Les six adresses sont `ordinaire.alpisafe@exemple.test`, `contributeur.alpisafe@exemple.test`, `gardien.alpisafe@exemple.test`, `second-gardien.alpisafe@exemple.test`, `gestionnaire.alpisafe@exemple.test` et `administrateur.alpisafe@exemple.test`. Puis **Claude** relance `npm run essai-supabase:comptes`, qui affiche la ligne à coller. Cette issue n'a pas été essayée : la fenêtre est connue par le [code du tableau de bord](https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/CreateUserModal.tsx) (lu le 27/12/2026), et rien ne dit qu'elle accepte une adresse en `.test`.

## 9. Lancer les essais

1. **Claude** : `npm run essai-supabase -- --garder`.
2. Lis le compte rendu : une ligne `Réussi` ou `Raté` par essai, puis `Gardé en base, sur les refuges fictifs`, puis `Bilan : … réussis, … ratés`. Les essais emploient deux refuges inventés. `--garder` y laisse des habilitations, une déclaration publiée, une proposition et une demande de rattachement en attente, pour le téléphone. Sans cette option, un ménage retire les habilitations et les déclarations, et refuse les demandes restantes.
3. S'il y a un `Raté`, demande à Claude d'expliquer la ligne. Si le message parle de `refuge_frequence`, la limite de 60 écritures par heure est atteinte : attends une heure, ou fais la remise à zéro (étape 12), puis relance. Avec `--garder`, rien n'est alors installé pour le téléphone. Un message `trop_de_demandes` veut dire qu'un compte fictif a envoyé 10 demandes en 24 heures : attends, ou fais la remise à zéro.

## 10. Voir le site en local, sur ce projet

`.env.local` est le fichier de réglages du site sur ton ordinateur. Toi seul le remplis.

1. **Claude** : « ouvre `.env.local` sans le lire, et crée-le s'il manque ». Ce fichier est caché : passe par Claude plutôt que par le Finder.
   **Toi** : s'il contient déjà des lignes Supabase, celles du vrai projet, mets un `#` devant pour les garder de côté.
2. **Toi** : ajoute, avec les noms exacts de `.env.example` :

```
NEXT_PUBLIC_ACCOUNTS_ENABLED=true
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_REFUGES_GARDIENS=true
```

Recopie toi-même l'adresse et la clé publique de l'étape 7, puis enregistre. **Ces interrupteurs s'allument en local seulement. Ne les ajoute jamais dans Vercel**, qui héberge le site en ligne.

3. **Claude** : `npm run build && npm run start`, puis « donne-moi l'adresse de mon ordinateur sur le réseau local ». Il répond quelque chose comme `192.168.1.20`. Le site répond sur `http://localhost:3000`, et sur `http://192.168.1.20:3000` (ton adresse) depuis un téléphone du même Wi-Fi. Si le téléphone ne joint pas l'ordinateur, le Wi-Fi isole peut-être les appareils entre eux : branche l'ordinateur sur le partage de connexion du téléphone et redemande l'adresse à Claude, elle a changé. Les échanges passent alors par ton forfait. Après tout changement dans `.env.local`, il faut relancer cette commande.
4. **Toi** : connecte-toi avec `administrateur.alpisafe@exemple.test` (ou ton adresse `+administrateur`) et le mot de passe de l'étape 7. La page `/fr/refuges/administration` doit s'afficher. Sur le téléphone, en HTTP, tu peux être déconnecté au bout d'environ une heure : les cookies renouvelés par le serveur sont réservés au HTTPS. Ce n'est pas un défaut du site, reconnecte-toi (déduit du code, non essayé).
5. Pour le téléphone : [liste à cocher](supabase-essai-telephone.md).

Ce qui a été vu le 27/12/2026, sur l'ordinateur seul, avec une fausse adresse Supabase : `next start` écoute sur le réseau sans option d'hôte ; les pages Compte, Mes refuges, Administration, Refuges et une fiche répondent par l'adresse réseau, dans un Chromium qui imite un Pixel 7. Sans HTTPS, le navigateur coupe le mode hors ligne (service worker) et la géolocalisation : ne les juge pas là. Depuis un vrai téléphone, l'accès a marché le 27/12/2026 par son partage de connexion ; le Wi-Fi employé ce jour-là isolait les appareils. Le pare-feu du Mac n'a pas été regardé. La commande `npm run dev` n'a pas été essayée depuis le réseau (la doc de Next.js dit qu'elle bloque les autres adresses sans réglage `allowedDevOrigins`).

## 11. Facultatif : essayer les vrais e-mails

Sur l'**ordinateur** seulement, pas sur le téléphone : les liens des e-mails de confirmation reviennent vers `http://localhost` (vu le 27/12/2026 sur la page de retour).

Le service d'e-mail fourni envoie **2 messages par heure**, et seulement aux membres de ton organisation Supabase (onglet **Team**) ([e-mails](https://supabase.com/docs/guides/auth/auth-smtp), lu le 27/12/2026). Aucune adresse de tiers, aucun service d'envoi (SMTP) payant.

1. **Toi** : réactive **Confirm email**.
2. **Toi** : sur `http://localhost:3000/fr/compte`, crée un compte avec ta propre adresse. Tu dois voir « Regarde ta boîte mail ».
3. **Toi** : ouvre le lien dans le même navigateur. Tu dois arriver connecté sur la page Compte. Sinon, note le message.
4. **Toi** : essaie « Mot de passe oublié ? » si tu veux.
5. **Toi** : supprime ce compte (« Supprimer mon compte »), puis désactive de nouveau **Confirm email** si tu relances les essais.

## 12. Ménage et remise à zéro

1. **Claude** : `npm run essai-supabase:menage` retire les habilitations et les déclarations des deux refuges fictifs, y compris celles faites au téléphone, et refuse les demandes restées en attente sur eux. Ce qui a été saisi sur un autre refuge reste.
2. Avec `npm run essai-supabase:menage -- --supprimer-les-comptes`, les six comptes partent aussi. Sans administrateur, la commande les garde et le dit ; son message donne l'option `--sans-menage` pour les supprimer quand même.
3. Le journal, les déclarations retirées et les demandes traitées restent. Pour tout vider : **Claude** copie `supabase/essais/remise-a-zero.sql`, **toi** vérifie le nom du projet, colle et clique **Run**. Sans la marque, il refuse et n'efface rien. Il retire aussi l'administrateur : recolle la ligne de l'étape 8 avant de nouveaux essais.

## 13. À la fin

1. **Claude** : arrête le site lancé à l'étape 10.
2. **Toi** : retire les quatre lignes ajoutées dans `.env.local`, et enlève le `#` devant tes anciennes lignes. N'ajoute rien dans Vercel.
3. **Toi** : mets le projet de test en pause (**Settings > General > Project availability > Pause Project**) ou supprime-le pour de bon (**Settings > General > Delete project**, sans retour possible) ([suppression](https://supabase.com/docs/guides/platform/delete-project), lu le 27/12/2026). Vérifie le nom deux fois.
4. Si le projet n'existe plus, supprime `.env.supabase-test`.

## Premier essai, le 27/12/2026

Tu l'as mené avec une session Claude, sur un projet gratuit en West EU (Paris), séparé de celui du site.

- **Base** : les cinq fichiers collés dans l'ordre. Le premier a été joué deux fois, sans effet. `pg_cron` a été accepté : le repli de l'étape 4 n'a pas servi.
- **Contrôle** : 82 lignes, bilan « 0 à corriger, 0 à regarder ». PGlite rend le même nombre de lignes.
- **Comptes** : les six comptes fictifs en `@exemple.test` ont été créés, « Confirm email » désactivé : Supabase a accepté ces adresses.
- **Essais** : `npm run essai-supabase -- --garder`, 18 réussis, 0 raté.
- **Site en local** : essayé sur l'ordinateur, puis sur ton téléphone par son partage de connexion. Connexion, administration et espace gardien : tu les as trouvés bons.
- **Ménage** : 5 habilitations et 2 déclarations retirées. Les comptes fictifs, l'administrateur et le journal sont restés.

Pas essayé ce jour-là : un lecteur d'écran (VoiceOver, TalkBack), le bloc « Déclaré par le refuge » d'une fiche (les refuges étaient fictifs), l'avis de gardiens sur les écrans.

Le projet de test est resté actif, « Confirm email » désactivé. Il occupe le second de tes deux projets gratuits. L'étape 13 reste à faire quand tu n'en as plus besoin.

### Depuis : le fichier 5 a changé (28/12/2026)

Les défauts mineurs relevés à la relecture des gardiens ont été corrigés dans le fichier 5 lui-même. Un fichier 6, les demandes de rattachement, s'ajoute ensuite. Le projet de test porte encore le 5 du 27/12/2026 et pas le 6. Tant que tu n'as pas collé les deux, le contrôle de l'étape 5 rend 92 lignes, avec un bilan `13 à corriger` : `Fonction public.refuge_reconfirmee_le(uuid,uuid)` pour le 5, douze lignes sur `refuge_demandes` et ses fonctions (table, `8 tables`) pour le 6. La remise à zéro et les essais scriptés demandent aussi le 6.

1. **Claude** : « copie le fichier 5 dans le presse-papiers ».
2. **Toi** : **SQL Editor**, nouvelle requête vide, colle, clique **Run**.
3. **Claude** : « copie le fichier 6 dans le presse-papiers ».
4. **Toi** : nouvelle requête vide, colle, **Run**. Le 5 d'abord, le 6 ensuite.
5. Relance le contrôle de l'étape 5 : 92 lignes, bilan `0 à corriger, 0 à regarder`.

Essayé dans PGlite seulement, pas sur ton projet : le nouveau 5 collé sur l'ancien, puis le 6, gardent les déclarations, les habilitations et le journal. Un texte déjà publié que le nouveau filtre refuserait reste publié : le filtre ne juge que ce qui s'écrit ensuite.

## Ce que ces essais ne prouvent pas

- Que le contrôle SQL et les essais scriptés voient chaque défaut d'un vrai projet Supabase : ils n'y ont tourné qu'une fois, le 27/12/2026. Avant, seulement dans PGlite (PostgreSQL 19 embarqué).
- Que le projet du site se comporte pareil : ses réglages, ses données et son historique diffèrent.
- La tenue sous beaucoup de personnes en même temps. Deux envois lancés ensemble ne prouvent pas qu'ils se sont croisés dans la base.
- Le CAPTCHA, un vrai service d'envoi d'e-mails, les sauvegardes, la pause d'un projet.
- La purge horaire des partages : le contrôle voit qu'elle est prévue, pas qu'elle tourne.
- Le site en ligne, en HTTPS : hors ligne et géolocalisation.
- Que les gardiens comprennent les écrans. Il faudra les essayer avec eux.
- Les migrations sont collées à la main : Supabase ne les note pas dans son historique ([migrations](https://supabase.com/docs/guides/deployment/database-migrations), lu le 27/12/2026).
