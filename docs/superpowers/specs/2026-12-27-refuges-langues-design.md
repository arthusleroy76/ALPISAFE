# Refuges & Abris en cinq langues (27/12/2026)

Section 17 du cahier des charges : français, anglais, italien, espagnol, allemand. Le reste d'AlpiSafe est en français, liens et en-tête compris. Le module passe donc le premier, comme l'audit du 25/12 l'avait retenu.

## Choix

- **Mots et mise en forme séparés.** `src/shared/i18n/refuges/<langue>.ts` ne contient que des données (chaînes, gabarits `{…}`, formes `one`/`other`). `texts.ts` en fait les textes : dates, nombres, pluriels, listes et noms de pays par `Intl`. La page envoie au navigateur les mots de sa seule langue.
- **Une langue ouvre quand sa traduction est relue.** `NEXT_PUBLIC_REFUGES_LANGUES` donne la liste (`en,it,es,de`), vide par défaut. Fermée, une langue répond 404 et n'apparaît ni dans le choix de langue, ni dans `hreflang`, ni dans le sitemap.
- **Adresses** : `/fr/refuges`, `/en/refuges`, `/it/refuges`, `/es/refuges`, `/de/refuges`. Le segment `[lang]` reste réservé au français : l'ouvrir donnerait `/en/carte` et toutes les autres pages en français sous une adresse anglaise. Quatre dossiers fixes `src/app/<langue>/`, avec une mise en page commune.
- **En-tête des pages traduites** : AlpiSafe, un lien « le reste du site, en français », le thème. Pas d'onglets, qui mèneraient tous à des pages françaises.
- **Jamais traduits** : noms des lieux, massifs français, textes repris tels quels d'une source.
- **Traduits** : pays, régions et exploitants (l'import les écrit en français), natures écrites par l'IGN, Trente et la Vénétie.
- **Horaires** : « du 20 juin au 20 septembre » reste français ; ailleurs, `20 June – 20 September`, écrit par `Intl`, sans préposition à accorder. Ce qui n'est pas lisible reste tel quel.
- **Carte** : noms du fond dans la langue de la page s'ils existent, puis en latin ; textes de la carte traduits.
- **Préparer** garde son bloc de refuges en français.

## Hors du lot

Le reste du site, la détection automatique de la langue du navigateur, la traduction des futures déclarations des gardiens.

## Avant d'ouvrir une langue

Une personne qui la parle relit son fichier. Les textes de sécurité (`notRescue`, `empty`, `winterExists`, `winterNote`, `staffedNote`) passent les premiers.

Termes relus par `mountain-expert` le 27/12/2026, qui n'est pas un locuteur natif. À trancher par la personne qui relit :

- italien : « Baita » pour une cabane, ou « Ricovero » ;
- allemand : « Hüttenpersonal vor Ort » et « Bewartung », choisis pour ne pas annoncer un tenancier ni un repas (le DAV distingue « bewirtschaftet » et « bewartet ») ;
- espagnol : « Régimen de guarda », « Refugio vivac » et « Refugio de invierno », non lus chez la FEDME.

## Code (27/12/2026)

- `src/shared/i18n/refuges/` : `<langue>.ts` (mots), `texts.ts` (mise en forme), `locales.ts`, `switch.ts` (interrupteur, seul lu par les fournisseurs pour ne pas alourdir les autres pages).
- `src/features/refuges/composants/catalogue/` : `texts.tsx` (contexte), `RefugesPage.tsx`, `TranslatedLayout.tsx`, `LanguageNav.tsx`, `words.ts` (serveur seulement).
- Mots ajoutés pour la carte : `frame.reliefCredit` et `frame.mapSpots` (bus, gare, station, abri, eau).
- Les pages traduites n'enregistrent pas le service worker. Celui d'une visite française précédente couvre tout le site : hors ligne, sa page de repli est en français.
