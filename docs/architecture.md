# Architecture

Next.js 16 (App Router, Cache Components), TypeScript strict, Tailwind 4, MapLibre GL JS 6.

| Couche | Dossier | Règle |
|---|---|---|
| Domaines | `src/domain` | Fonctions pures, sans React ni réseau, tests écrits d'abord (GPX, statistiques, profil, fonds, bascule 2D/3D, parcours et relief de l'accueil) |
| Fournisseurs | `src/providers` | Seul endroit qui connaît les URL, attributions et variables publiques |
| Carte | `src/map` | `buildStyle(état)` produit tout le style ; MapLibre applique les différences |
| Interface | `src/components`, `src/app/[lang]` | La carte est chargée après l'hydratation ; les textes sont rendus côté serveur |
| Persistance | `src/lib` | Préférences d'affichage en `localStorage`, sans trace ni position. Une sortie (trace comprise) n'est écrite en IndexedDB que sur demande (`outing-store.ts`) et se supprime |
| Design | `src/design/tokens.ts` | Source unique des couleurs et polices (CSS et carte) |

Accueil : `src/components/home` relie le défilement natif (`home-controller.ts`, parcours pur dans `src/domain/home/journey.ts`) à la scène Three.js (`mountain-scene.ts`, seul fichier qui importe `three`, chargé à la demande) ; `motion.ts` anime lettres, cartes et boutons. Le relief est cuit par `node scripts/make-relief.mjs` (aucune tuile demandée par le visiteur). Fond noir : `NightMarker` dans l'en-tête et `nightCss` dans les tokens.

Tracé à la main : points et GPX dans `src/domain/outing/draw.ts`, saisie dans `DrawPanel` ; le résultat est lu comme n'importe quel GPX (route, sans altitude).

Recherche de lieux : requêtes et lecture des réponses dans `src/domain/search/places.ts`, envoi dans `src/lib/place-search.ts`, état dans `usePlaceSearch`, onglet « Lieux » dans `PlacesPanel` ; le repère est un marqueur MapLibre, hors du style.

Météo : demande, lecture de la réponse et écriture des valeurs dans `src/domain/weather/forecast.ts` (fonctions pures), envoi dans `src/lib/weather.ts`, état dans `useWeather`, onglet « Météo » dans `WeatherPanel` ; le point est un marqueur MapLibre. L’appel part du navigateur ; l’offre payante d’Open-Meteo a une clé, qui exigera de passer par un serveur.

Navigation : entrées dans `src/domain/nav.ts` (`NavLinks`, qui lit l'adresse sous `Suspense`) ; l'onglet du panneau de la carte s'écrit dans l'adresse (`domain/map/panel-tab.ts`, `PanelUrl`).

Bulletin d’avalanche : lecture et zone dans `src/domain/avalanche/slf.ts`, relais serveur avec cache dans `src/lib/avalanche-server.ts` et `app/api/avalanche/ch`, section `AvalancheSection` de l’onglet Météo.

Préparation de sortie : calculs purs dans `src/domain/outing` (horaire, points de passage, variante, demi-tour, cotation saisie, référentiels publiés dans `scales.ts`, comparaison dans `compare.ts` avec la pente de `domain/track/slope.ts`, forme enregistrée), onglet « Préparer » (cinq étapes) dans `src/components/outing`, état regroupé dans `useOuting`. Export : `export-gpx.ts` et `sheet.ts` (HTML autonome, tout texte échappé), remis par `src/lib/files.ts`.

Carte : elle occupe la page ; `visiblePadding` indique à MapLibre ce que recouvrent l'en-tête et le panneau.

Flux d'un import : fichier → `parseGpx` → `buildProfile` et `computeStats` → sources GeoJSON du style → profil SVG. Rien n'est envoyé à un serveur.

Santé des services : quatre échecs de tuiles consécutifs déclarent l'IGN ou le relief injoignable jusqu'au nouvel essai.

Modules à venir (un dossier de domaine chacun) : itinéraires, avalanches, refuges, climat, sorties, GPS, matériel, marketplace, communauté, analytics. Backend envisagé : Supabase avec contrôles d'accès côté serveur, à partir des sorties enregistrées. La marketplace avancera sur `feat/marketplace`.

Comptes : Supabase Auth via `@supabase/ssr`, derrière `providers.accounts` (interrupteur `NEXT_PUBLIC_ACCOUNTS_ENABLED`, éteint en ligne). Logique pure dans `src/domain/accounts/accounts.ts` (validation du mot de passe, classement des erreurs sans énumération de comptes) ; clients dans `src/lib/supabase-browser.ts` et `src/lib/supabase-server.ts`, jamais créés si éteint ; `src/proxy.ts` rafraîchit la session à chaque requête ; page `/fr/compte` (onglets créer/se connecter), retour des e-mails en `compte/retour/route.ts`, nouveau mot de passe en `compte/nouveau-mot-de-passe`. Conception : `superpowers/specs/2026-12-17-comptes-design.md`.
Sorties dans le compte : table `public.sorties` (RLS, `supabase/migrations/20261217000000_sorties.sql`), logique pure dans `src/domain/accounts/outings.ts`, accès navigateur dans `src/lib/account-outings.ts`, interface dans `src/components/outing/AccountOutings.tsx` (connecté seulement). Conception : `superpowers/specs/2026-12-17-sorties-compte-design.md`.
