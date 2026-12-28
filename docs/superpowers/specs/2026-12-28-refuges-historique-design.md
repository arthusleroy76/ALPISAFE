# Refuges & Abris : l'historique des changements d'une fiche

Lot du cahier des charges, sections 14 (« Enregistrer les changements ») et 18 (« Historique saisonnier »). Écrit le 28/12/2026.

## But

Chaque import remplace les informations d'une fiche. La valeur précédente disparaît du site, seul Git la garde. Ce lot enregistre, à chaque import, les valeurs que la source a remplacées, et les montre sur la fiche.

Rien ne s'affiche à la livraison : le catalogue n'a été lu qu'une fois chez OpenStreetMap, le 25/12/2026. Sans ce lot, le prochain import effacerait les premières anciennes valeurs.

## Ce qui est enregistré

Un changement est gardé quand toutes ces conditions sont vraies, pour une fiche déjà publiée (même identifiant) :

1. la fiche porte les mêmes objets OpenStreetMap avant et après ;
2. la date de modification d'au moins un de ces objets a avancé ;
3. un champ suivi avait au moins une valeur avant et en a au moins une après, et l'ensemble des valeurs diffère.

La condition 2 écarte les changements qui viennent de nos règles de lecture. La condition 3 écarte les apparitions et les disparitions : une valeur qui n'est plus écrite n'est pas un « non », et elle peut avoir été retirée par une de nos règles (nature du lieu, nombres incohérents). La condition 1 écarte les doublons réunis ou séparés entre deux imports.

**Champs suivis** : les six états, la période habituelle, l'existence et la capacité du local d'hiver, la capacité, les lits, l'eau, les services, la réservation possible et les champs lus en plus (cuisine, chiens, espèces, carte, nuitée, fermé à clé). Pas les sites ni l'exploitant : ce sont des liens et des noms, pas l'évolution du lieu.

**Forme** : `Structure.history?: Change[]`, absent quand il est vide, donc les fichiers publiés ne changent pas à la livraison.

```ts
type Change = {
  field: ClaimField; source: "osm";
  /** Valeurs triées, telles qu'écrites dans les informations. */
  from: string[]; to: string[];
  /** Dates de modification de la source avant et après : le changement a eu lieu entre les deux. */
  after: string | null; by: string;
};
```

`after` et `by` sont les bornes du changement (précisées ci-dessous). Le plus récent d'abord, à dates égales dans l'ordre des champs. Rejouer le même import n'ajoute rien, puisque les dates n'ont pas avancé. Une fiche que la source ne donne plus, ou d'une case non lue, garde son historique.

## Règles précisées à l'écriture (28/12/2026)

- Les objets sont comparés un à un par leur référence. Seuls ceux dont la date a avancé bornent le changement : `after` est la plus ancienne de leurs dates d'avant, `by` la plus récente de leurs dates d'après. Un objet resté tel quel, même plus récent, ne borne rien. Avec un seul objet, ce sont ses deux dates.
- Une date absente ou mal formée ne permet pas de dire qu'elle a avancé. Si aucune date connue n'a avancé, rien n'est enregistré. Si une date a avancé mais qu'un autre objet de la fiche n'avait pas de date avant, `after` vaut `null` (« au plus tard le »), puisque le changement peut venir de cet objet.
- La valeur `inconnu` compte comme une valeur absente.
- Quand l'ensemble d'avant contient celui d'après, ou l'inverse, des valeurs ont seulement été ajoutées ou retirées : rien n'est enregistré, le bloc dirait « remplacée » à tort (relecture du 28/12/2026).
- La période habituelle se compare sur les périodes lues, sans leur ordre ni leur écriture (« Jun-Sep » et « Jun-Sep 00:00-24:00 » sont les mêmes). Un texte illisible se compare tel qu'écrit.
- Un changement déjà noté (même champ, mêmes nouvelles valeurs, même date `by`) n'est pas noté une seconde fois : cela arrive quand des données plus anciennes (cache, miroir en retard) sont relues entre deux imports récents. La première borne gardée est celle de la première note.
- Une valeur que la règle sur la nature du lieu ne laisserait plus publier (cuisine, nuitée gratuite, pas fermé à clé sur un refuge) ne fait pas à elle seule un changement, même à côté d'une autre valeur gardée.
- Case non relue : la fiche d'avant est comparée à ce qui vient d'être lu, avant d'être complétée. Un objet resté dans la case non lue fait donc échouer la condition 1.

## Ce que l'historique ne sait pas

- Une ouverture ou une fermeture du jour : aucune source lue ne la donne. Les saisons passées viendront des déclarations des gardiens (phase 3), gardées à part.
- Une valeur remplacée deux fois entre deux imports : seules la première et la dernière sont vues.
- Une seconde modification le même jour chez la source : la date, au jour près, n'a pas avancé.
- La liste « Changements enregistrés » du rapport est celle du passage qui les a notés : relancer le script sur les mêmes données la vide, les fiches gardent leur historique.
- L'historique d'une fiche réunie à une autre : celui de la fiche gardée reste, l'autre est perdu.
- Un import qui change à la fois nos règles de lecture et les données : changer une règle se fait depuis le cache, avant l'import par le réseau. Règle à écrire dans le script.

## Données plus anciennes que le catalogue publié

Une instance Overpass en retard, ou un cache plus vieux que le catalogue, ferait revenir d'anciennes valeurs sur les fiches. Pour chaque case, la date des données de la réponse (`timestamp_osm_base`, au jour) doit être au moins égale à la plus récente date de modification OpenStreetMap des fiches déjà publiées dans la case, fiches marquées absentes comprises. Une case sans fiche publiée ou sans date n'a pas de limite ; sans date de données lisible, une réponse est refusée s'il y a une limite. Une réponse du réseau trop ancienne n'est pas gardée et l'instance suivante est essayée. Un retard ne dit pas que la demande est trop lourde : le découpage se décide sur la réponse de la première instance qui n'est pas en retard. Si toutes sont en retard, la case est non lue, sans découpage. Une réponse trop ancienne déjà au cache arrête l'import avant toute écriture du catalogue. `--cache` importe sans réseau.

La règle couvre toute modification publiée, puisque la limite est la plus récente de la case. Deux retards lui échappent : un objet que la source a supprimé depuis peut réapparaître, et les dates étant au jour près, une seconde modification du même jour peut manquer.

À l'inverse, une fiche réunie à cheval sur deux cases compte toutes ses références dans la case de la fiche. La limite de cette case peut alors venir d'un objet lu dans la case voisine, à une date plus récente : `--cache` s'arrête à tort et demande `--neuf`. La position de chaque objet n'est pas publiée, la limite ne peut donc pas l'écarter.

## Fiche

Un bloc « Valeurs remplacées dans la source » après « Dernière confirmation », seulement s'il y a au moins un changement. Une ligne par changement : le champ, l'ancienne valeur et la nouvelle avec les mêmes mots que la fiche, puis la source et les deux dates. Une phrase sous le titre dit la limite : il peut s'agir d'une correction, et cela ne dit ni que le lieu a changé, ni ce qu'il en est aujourd'hui. La valeur qui remplace garde la limite que la fiche écrit déjà sous elle (« Cela ne dit pas que le lieu est ouvert. »), sauf quand la source en donne deux.

Un champ dont la dernière valeur notée n'est plus celle de la fiche n'a aucune ligne, ni la dernière ni les plus anciennes : le bloc republierait une valeur que la source ou une de nos règles a retirée, ou que des données plus anciennes ont remplacée. Il reste dans les données et revient si la fiche reprend cette valeur. Proposé par l'expert montagne, retenu le 28/12/2026.

Mots revus sur avis de l'expert montagne (28/12/2026), dans les cinq langues ; les quatre traductions restent à relire par des locuteurs :

| Clé | Français |
|---|---|
| titre | Valeurs remplacées dans la source |
| limite | Ce peut être une correction. Cela ne dit ni que le lieu a changé, ni ce qu’il en est aujourd’hui. |
| valeurs | « Ancienne valeur : 40 places. », puis à la ligne « Remplacée par : 52 places. » |
| dates | « OpenStreetMap : remplacée entre le 3 août 2026 et le 12 janvier 2027 », ou « OpenStreetMap : remplacée au plus tard le 12 janvier 2027 » si la première date est inconnue |

« Remplacée par » et non « Maintenant » : la phrase parle de la donnée, et la valeur a pu changer encore depuis. « Changements » seul se lirait « le lieu a changé ».

## Rapport d'import

Une section « Changements enregistrés » : le nombre par champ, et la liste des changements de cet import (fiche, champ, avant, après), à relire avant de publier.

## Vérifications attendues

- Un test par condition et par exception ci-dessus, vu échouer avant le code.
- Import relancé depuis le cache : aucun fichier de `public/data/refuges/` ne change.
- Essai avec un second import fabriqué dans un test, de bout en bout : import, fichier de case, fiche.
- Mêmes clés dans les cinq langues ; `points.json` ne porte pas l'historique.
- Fiche regardée à 412, 768 et 1280 px, en clair et en sombre, avec un historique fabriqué.
