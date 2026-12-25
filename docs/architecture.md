# Architecture

Next.js 16 (App Router, Cache Components), TypeScript strict, Tailwind 4, MapLibre GL JS 6.

Le code est rangé par fonctionnalité. Le tableau « Où modifier quoi ? » est dans le [README](../README.md) ; les anciens chemins sont dans [correspondance-chemins.md](correspondance-chemins.md).

| Dossier | Contenu | Règle |
|---|---|---|
| `src/app` | Pages et routes API | Emplacement imposé par Next.js. Une page assemble, le code vient des fonctionnalités |
| `src/features/<nom>/logique` | Fonctions pures (`relief` et `style` pour la carte) | Sans React ni réseau, tests écrits d'abord |
| `src/features/<nom>/donnees` | Appels réseau, relais du serveur, stockage | Rien ne part sans action de la personne. Une sortie n'est écrite en IndexedDB que sur demande (`outing-store.ts`) et se supprime |
| `src/features/<nom>/composants` | Interface de la fonctionnalité | La carte est chargée après l'hydratation ; les textes sont rendus côté serveur |
| `src/ui` | Mise en page, composants génériques, styles | `src/ui/styles/tokens.ts` : source unique des couleurs et polices (CSS et carte) |
| `src/shared/providers` | Fournisseurs | Seul endroit qui connaît les URL, attributions et variables publiques |
| `src/shared` | Code utilisé par plusieurs fonctionnalités | GPX, trace, textes, recherche de lieux, SEO, sécurité, stockage. Un code qui ne sert qu'à une fonctionnalité n'y va pas |

Style de carte : `buildStyle(état)`, dans `src/features/carte/style/style.ts`, produit tout le style ; MapLibre applique les différences.

Une fonctionnalité peut en utiliser une autre : la préparation lit la météo, les bulletins et les refuges, et l'atelier `/fr/carte/outils` (`MapExplorer.tsx`) les relie presque toutes.

Accueil : `src/features/accueil/composants` relie le défilement natif (`home-controller.ts`, parcours pur dans `src/features/accueil/logique/journey.ts`) à la scène Three.js (`mountain-scene.ts`, seul fichier qui importe `three`, chargé à la demande) ; `motion.ts` anime lettres, cartes et boutons. Le relief est cuit par `node scripts/make-relief.mjs` (aucune tuile demandée par le visiteur). Fond noir : `NightMarker` dans l'en-tête et `nightCss` dans les tokens.

Tracé à la main : points et GPX dans `src/features/preparation-sorties/logique/sortie/draw.ts`, saisie dans `DrawPanel` ; le résultat est lu comme n'importe quel GPX (route, sans altitude).

Recherche de lieux : requêtes et lecture des réponses dans `src/shared/recherche-lieux/places.ts`, envoi dans `src/shared/recherche-lieux/place-search.ts`, état dans `usePlaceSearch`, onglet « Lieux » dans `PlacesPanel` ; le repère est un marqueur MapLibre, hors du style.

Météo : demande, lecture de la réponse et écriture des valeurs dans `src/features/meteo-avalanches/meteo/logique/forecast.ts` (fonctions pures), envoi dans `src/features/meteo-avalanches/meteo/donnees/weather.ts`, état dans `useWeather`, onglet « Météo » dans `WeatherPanel` ; le point est un marqueur MapLibre. L’appel part du navigateur ; l’offre payante d’Open-Meteo a une clé, qui exigera de passer par un serveur.

Navigation : entrées dans `src/ui/layout/nav.ts` (`NavLinks`, qui lit l'adresse sous `Suspense`) ; l'onglet du panneau de la carte s'écrit dans l'adresse (`src/features/carte/logique/panel-tab.ts`, `PanelUrl`).

Bulletin d’avalanche : lecture et zone dans `src/features/meteo-avalanches/avalanches/logique/slf.ts`, relais serveur avec cache dans `src/features/meteo-avalanches/avalanches/donnees/avalanche-server.ts` et `app/api/avalanche/ch`, section `AvalancheSection` de l’onglet Météo.

Préparation de sortie : calculs purs dans `src/features/preparation-sorties/logique/sortie` (horaire, points de passage, variante, demi-tour, cotation saisie, référentiels publiés dans `scales.ts`, comparaison dans `compare.ts` avec la pente de `src/shared/trace/slope.ts`, forme enregistrée), onglet « Préparer » (cinq étapes) dans `src/features/preparation-sorties/composants/atelier`, état regroupé dans `useOuting`. Export : `export-gpx.ts` et `sheet.ts` (HTML autonome, tout texte échappé), remis par `src/shared/stockage/files.ts`.

Carte : elle occupe la page ; `visiblePadding` indique à MapLibre ce que recouvrent l'en-tête et le panneau.

Flux d'un import : fichier → `parseGpx` → `buildProfile` et `computeStats` → sources GeoJSON du style → profil SVG. Rien n'est envoyé à un serveur.

Santé des services : quatre échecs de tuiles consécutifs déclarent l'IGN ou le relief injoignable jusqu'au nouvel essai.

Modules à venir (un dossier dans `src/features` chacun) : itinéraires, avalanches, refuges, climat, sorties, GPS, matériel, marketplace, communauté, analytics. Backend envisagé : Supabase avec contrôles d'accès côté serveur, à partir des sorties enregistrées. La marketplace avancera sur `feat/marketplace`.

Comptes : Supabase Auth via `@supabase/ssr`, derrière `providers.accounts` (interrupteur `NEXT_PUBLIC_ACCOUNTS_ENABLED`, éteint en ligne). Logique pure dans `src/features/comptes/logique/accounts.ts` (validation du mot de passe, classement des erreurs sans énumération de comptes) ; clients dans `src/shared/supabase/supabase-browser.ts` et `src/shared/supabase/supabase-server.ts`, jamais créés si éteint ; `src/proxy.ts` rafraîchit la session à chaque requête ; page `/fr/compte` (onglets créer/se connecter), retour des e-mails en `compte/retour/route.ts`, nouveau mot de passe en `compte/nouveau-mot-de-passe`. Conception : `superpowers/specs/2026-12-17-comptes-design.md`.
Sorties dans le compte : table `public.sorties` (RLS, `supabase/migrations/20261217000000_sorties.sql`), logique pure dans `src/features/comptes/logique/outings.ts`, accès navigateur dans `src/features/comptes/donnees/account-outings.ts`, interface dans `src/features/comptes/composants/AccountOutings.tsx` (connecté seulement). Conception : `superpowers/specs/2026-12-17-sorties-compte-design.md`.
