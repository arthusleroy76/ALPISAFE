# Performance : budget et mesures

Cible (Core Web Vitals, seuil « bon ») : LCP < 2,5 s, INP < 200 ms, CLS < 0,1.
Ce sont ici des **mesures de laboratoire**. Les données d'usage réelles (Search Console, Vercel Speed Insights) ne sont pas branchées : il faut un accord pour ça.

## Ce qui est vérifié à chaque passage des parcours

`tests/e2e/performance.spec.ts`, sur ordinateur :

| Page | JavaScript max | Styles max | Polices max | CLS max |
|---|---|---|---|---|
| `/fr` | 420 Ko | 24 Ko | 64 Ko | 0,1 |
| `/fr/carte` | 530 Ko | 30 Ko | 64 Ko | 0,1 |
| `/fr/carte/outils` | 600 Ko | 36 Ko | 64 Ko | 0,1 |
| `/fr/preparer` | 560 Ko | 35 Ko | 64 Ko | 0,1 |
| `/fr/sources` | 300 Ko | 24 Ko | 64 Ko | 0,1 |
| `/fr/securite` | 300 Ko | 24 Ko | 64 Ko | 0,1 |

Poids compressés, servis par AlpiSafe seulement (tuiles, relief et services à part). Sur téléphone simulé, `mobile.spec.ts` vérifie aussi le CLS de l'accueil et de la carte.
Relever un budget se fait dans `performance.spec.ts`, en le disant dans le commit.

Le 22/12/2026, le plafond de `/fr/carte` est descendu de 640 à 600 Ko. Le configurateur de sortie (#49) chargeait déjà « Organisation », « Conditions » et la recherche d'itinéraire à la demande : 570 Ko mesurés au premier affichage. Avec « Lieux et couches » différé à son tour, 567 Ko, soit 3 Ko de moins seulement. L'apport principal est ailleurs : ces blocs se redemandent après un échec et arrivent d'avance en cas de réseau fragile. Voir `docs/superpowers/specs/2026-12-22-carte-blocs-differes-design.md`.

Le poids se mesure service worker bloqué : une réponse qu'il relaie est annoncée à sa taille décompressée (le 22/12/2026, `/fr` rechargé sous son contrôle : 1285 Ko lus au lieu de 373).

Le 28/12/2026, les textes d'écrans absents du premier affichage sont sortis de `src/shared/i18n/fr.ts` (bulletins d'avalanche, carte complète, atelier de sortie, suivi GPS, compte et alertes, pages d'outils), qui passe de 114 à 54 Ko de source. Mesuré avant puis après, service worker bloqué : `/fr/carte` 529,9 puis 512,7 Ko, `/fr/preparer` 558,3 puis 541,1, `/fr/carte/outils` 593,2 puis 590,9, `/fr/hors-ligne` 242,2 puis 229,4, `/fr` 376,8 inchangé. Un texte ajouté à `fr.ts` pèse sur toutes les pages qui le chargent : un bloc qui ne s'ouvre qu'après un geste, ou sur une seule page, garde ses textes dans son propre `fr-*.ts`.

Le 29/12/2026, `/fr/hors-ligne` pesait 236 ou 275 Ko selon les passages. Avant la lecture des sorties gardées dans IndexedDB, le premier lien du pied de page est à 968 px du haut ; une fois la liste affichée, à 1053 px. Next précharge les liens jusqu'à 200 px sous l'écran, donc jusqu'à 1000 px pour une fenêtre de 800 : `/fr/carte` et `/fr/sources` partaient quand la lecture finissait après la première observation. Le pied de cette page ne précharge plus rien (`<SiteFooter prefetch={false} />`), comme celui de `/fr/observation`, et le plafond de 260 Ko ne change pas.

## Mesure en conditions de téléphone

`node scripts/mesure-performance.mjs [adresse] [mobile|ordinateur]`, sur un build lancé à part. Par défaut, les conditions sont celles d'un téléphone simulé : Pixel 7, réseau à 150 ms d'aller-retour et 1,6 Mb/s, processeur 4 fois plus lent.

Relevé du 10 décembre 2026 (build local, Mac ; « appui » = la plus longue réponse à un appui, ce qui approche l'INP) :

| Page | FCP | LCP | CLS | Appui | JS servi |
|---|---|---|---|---|---|
| `/fr` | 1,19 s | 2,04 s | 0,008 | 88 ms | 483 Ko |
| `/fr/carte` | 0,79 s | 0,79 s | 0,022 | 48 ms | 570 Ko |
| `/fr/sources` | 1,12 s | 1,12 s | 0 | 48 ms | 264 Ko |
| `/fr/securite` | 0,49 s | 0,49 s | 0,035 | 32 ms | 264 Ko |

À retenir :
- L'accueil 3D est le plus proche de la limite : 2,04 s pour 2,5 s. C'est la page à surveiller.
- Les pages ne pèsent que leur propre code : la carte (MapLibre) n'est chargée que sur les pages qui en montrent une.

Le 24/12/2026, la carte réduite (`/fr/carte` : recherche de lieu, zoom, crédits) pèse 521 Ko de JavaScript et 28 Ko de styles, contre 579 Ko et 27 Ko pour les outils (`/fr/carte/outils`). L'essentiel est MapLibre.
- Un gros GPX (10 Mo) est lu dans un worker : un seul blocage de 88 ms au lieu d'environ 530 ms.

Limites :
- Un Mac ralenti 4 fois reste plus rapide qu'un téléphone d'entrée de gamme.
- WebGL est rendu par le logiciel (SwiftShader).
- Le build est local, sans le réseau de Vercel.
- Il faut encore mesurer sur de vrais appareils (§19 de `reste-a-faire.md`) et sur le site en ligne.
