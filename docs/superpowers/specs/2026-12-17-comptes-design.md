# Comptes d'utilisateur, derrière un interrupteur éteint (17/12/2026)

## Intention

La personne demande « une interface de connexion pour créer un compte en tant qu'utilisateur ». Les comptes débloquent plus tard les sorties sauvegardées, le partage GPS (sprint 4) et la marketplace (sprint 5), §10 et §11 du prompt maître (« Compte pour sorties sauvegardées, favoris, matériel, annonces et contributions »).

## Contraintes

- Décision du 14/12/2026 (`demandes-en-attente.md` 1.3) : aucune donnée d'utilisateur avant l'offre Pro de Supabase et la signature du DPA. Décision du 17/12/2026 : on reste gratuit pour l'instant (offre Free).
- Une adresse e-mail est une donnée personnelle : ouvrir l'inscription au public demande aussi la page de confidentialité relue par un juriste et un service d'envoi d'e-mails (le serveur d'e-mails par défaut de Supabase est très limité).
- Donc : tout est construit pour de vrai, mais **éteint en ligne**. Essais en local et en préversion, comptes de test seulement, sur le projet Free (Paris).
- Aucun secret côté client : seulement l'URL du projet et la clé publique (`anon`). La clé `service_role` n'est jamais utilisée. Les deux valeurs sont posées par la personne dans `.env.local`, jamais lues ni affichées.
- « Aucun faux bouton » : rien n'apparaît quand l'interrupteur est éteint.

## Objectifs, non-objectifs

- Objectifs : créer un compte (e-mail et mot de passe, e-mail de confirmation), se connecter, se déconnecter, mot de passe oublié et nouveau mot de passe, savoir dans l'en-tête si on est connecté.
- Non-objectifs de ce lot : rattacher les sorties au compte, profil, connexion par Google ou Apple, CAPTCHA (à brancher avant l'ouverture : il demande un compte chez hCaptcha ou Cloudflare Turnstile). Suppression de compte en libre-service faite le 17/12 (`2026-12-17-suppression-compte-design.md`).
- Anti-objectifs : un compte réel en ligne avant Pro, DPA et confidentialité ; un secret dans le navigateur ; une page de compte dans le sitemap.

## Approches

1. **Supabase Auth avec `@supabase/ssr`, interrupteur `NEXT_PUBLIC_ACCOUNTS_ENABLED`** (retenue) : la bibliothèque officielle, session dans des cookies rafraîchis par le serveur, sécurité ligne par ligne prête pour les lots suivants.
2. Auth.js ou une authentification maison : écartée, la base est déjà Supabase (décision du 4/12) et une auth maison multiplie les risques.
3. Maquette sans serveur : écartée, ce serait un faux bouton.

## Conception

- `providers.accounts` : allumé seulement si `NEXT_PUBLIC_ACCOUNTS_ENABLED === "true"` et si l'URL et la clé publique sont présentes.
- Page `/fr/compte` : onglets « Créer un compte » et « Se connecter » ; liens « Mot de passe oublié ». Page de retour pour la confirmation de l'e-mail et le nouveau mot de passe. `notFound()` si éteint ; `noindex`, hors sitemap, `Disallow` dans robots.
- En-tête : lien « Compte » (ou « Mon compte » une fois connecté) seulement si allumé.
- Messages d'erreur en français, sans dire si une adresse existe déjà (pas d'énumération de comptes).
- Mot de passe : 10 caractères au moins, vérifié dans le navigateur et par Supabase.
- Rafraîchissement de la session dans le fichier de requêtes de Next (proxy ou middleware selon la version), seulement si allumé.
- Tests : interrupteur (unitaires), formulaires et messages (unitaires ou e2e avec les appels à Supabase interceptés), état éteint en e2e (pas de lien, `/fr/compte` en 404).

## Laissé au constructeur

Découpage des composants, nom exact des fichiers, choix entre appels depuis le navigateur ou actions serveur tant que les appels restent testables sans vrai serveur Supabase.

## Réglages Supabase à faire avant d'allumer l'interrupteur (relecture sécurité du 17/12/2026)

Dans le tableau de bord du projet (Authentication → Settings), en plus de Pro, du DPA et de la confidentialité (§ Contraintes) :
- « Confirm email » activé (sinon un compte est actif sans adresse vérifiée).
- Longueur minimale du mot de passe posée à 10, pour que le serveur applique la même règle que le navigateur.
- « Secure password change » activé (une session récente est exigée pour changer le mot de passe, pas seulement le lien reçu).
- Un CAPTCHA (hCaptcha ou Cloudflare Turnstile) branché sur inscription, connexion et mot de passe oublié.
- URL de redirection en liste blanche (Authentication → URL Configuration) : seules les adresses `/fr/compte/retour` du site (et `http://localhost:3000/fr/compte/retour` en local) y figurent.

## Lisibilité de la page (21/12/2026)

La page `/fr/compte` suit le système « Glacier » des autres pages : sélecteur Créer / Se connecter en pilules, placé dans le flux juste au-dessus du formulaire (classe `compte-tabs`, rôles `tablist` et `tab` inchangés ; l'ancienne classe `tabs` est celle de la barre de la carte, fixée en bas sur téléphone). Champs de 46 px de haut avec un trait de 1 px, aide « 10 caractères au moins » reliée par `aria-describedby`, bouton principal en pilule pleine, « Mot de passe oublié ? » en lien. Les messages sont des textes complets dans un bloc `notice`, jamais une couleur seule. Connecté, l'ordre reste : adresse, déconnexion, puis « Supprimer mon compte » séparé par un trait, avec la confirmation par adresse et mot de passe inchangée. Styles dans la section `.compte*` de `globals.css`. Parcours : `tests/e2e/comptes-sans-camptocamp.spec.ts` (position des onglets, cadres, hauteurs, pas de défilement horizontal, axe en clair et en sombre).
