# Refuges & Abris, phase 1 : plan du socle

**But :** un catalogue en fichiers des refuges et abris des Alpes et des Pyrénées, chaque valeur portant sa source et sa date.
**Conception :** [audit et proposition](../specs/2026-12-25-refuges-abris-audit.md), option A, validée par la personne le 25/12/2026 (« Lancer la phase 1 »).
**Exécution :** agents du projet (`AGENTS.md`), un lot de code et deux recherches de sources en parallèle, puis relecture.

## Contraintes

- Aucune interface, aucun onglet, aucune migration, aucune dépendance ajoutée, aucune dépense, aucun message envoyé.
- Aucun état déduit d'un autre. Une donnée absente reste inconnue, jamais négative.
- Jamais le mot « sûr », ni une garantie d'abri.
- refuges.info : jamais copié en masse. Seul le numéro de fiche déjà présent dans OpenStreetMap (`ref:refuges.info`) est gardé comme référence.
- Données personnelles : ni téléphone, ni e-mail, ni nom de personne importés. `operator` n'est gardé que s'il désigne un club ou un organisme reconnu.
- Les sorties enregistrées (`KeptHut`) et le code actuel des refuges ne changent pas.

## À surveiller

1. Réponse Overpass tronquée (200 avec `remark`) : la case est redécoupée, jamais comptée comme vide.
2. Structure absente d'un nouvel import : gardée et marquée, jamais effacée en silence.
3. Objet OSM redessiné (point devenu bâtiment) : même identifiant AlpiSafe.
4. Refuge sur une frontière : un seul enregistrement, les deux pays possibles.
5. Date dans le futur ou illisible : traitée comme inconnue, jamais comme récente.

## Lot 1 : modèle

Fichiers : `src/features/refuges/logique/catalogue/structure.ts`, `claims.ts`, tests `src/features/refuges/tests/catalogue-*.test.ts`.

```ts
type Category = "refuge" | "cabane" | "abri" | "bivouac" | "autre"; // jamais « gardé » : c'est un état
type Reference = { source: SourceId; ref: string; url: string | null; collectedOn: string };
type Structure = {
  id: string; name: string | null; otherNames: { lang: string | null; name: string }[]; category: Category;
  lat: number; lng: number; altitude: number | null; countries: string[]; region: string | null; massif: string | null;
  references: Reference[]; claims: Claim[]; missingSince: string | null;
};
type Claim = {
  field: ClaimField; value: string; source: SourceId; sourceDate: string | null; collectedOn: string;
  confirmedOn: string | null; author: string | null; level: "importe" | "declare" | "verifie" | "signale"; validDays: number | null;
};
type StateField = "ouverture" | "gardiennage" | "presence" | "espaceHiver" | "reservation" | "acces";
type Reliability = "confirme" | "declare" | "a-actualiser" | "signalement" | "inconnu";
readState(structure, field: StateField, today): { value: string; reliability: Reliability; claim: Claim | null; lastKnown: Claim | null };
```

- Valeurs permises par état : celles de la section 6 du cahier des charges, toutes avec `inconnu`.
- Une valeur périmée rend `value: "inconnu"`, `reliability: "a-actualiser"` et `lastKnown`.
- Un `importe` sans `confirmedOn` ne rend jamais `confirme` ni `declare` : `a-actualiser`, avec `lastKnown`.
- Un `signale` ne remplace jamais une valeur ; il met la fiabilité à `signalement`.
- Durées par défaut, dans une seule table (choix à confirmer par la personne) : présence 2 jours, accès 7, ouverture 14, espace hiver 60, gardiennage 120, réservation 180, services et capacité 730.

Tests obligatoires : fermé avec espace hiver disponible ; ouvert et non gardé, présence inconnue ; ancienne confirmation ; signalement contre information officielle ; import institutionnel sans ouverture ni gardiennage ; un champ confirmé n'en rafraîchit pas un autre ; date future.

## Lot 2 : lecture, géographie, doublons

Fichiers, même dossier : `osm.ts`, `geography.ts`, `duplicates.ts`, `cells.ts`.

- `alpine_hut` donne « refuge », `wilderness_hut` « cabane », `amenity=shelter` avec `shelter_type=basic_hut` « abri », `bivouac` seulement sur balise explicite. Aucun ne donne un gardiennage.
- `opening_hours` donne une période habituelle, jamais l'ouverture. `winter_room=yes` donne « possède un espace hiver », jamais « disponible ».
- `check_date` seul vaut confirmation ; la date de l'objet est sa dernière modification.
- Massif : contours de Météo-France en France ; ailleurs `null` tant qu'aucune source permise n'est retenue.
- Doublons : même référence, fusion ; nom distinctif identique, même catégorie et 150 m au plus, fusion ; nom proche ou moins de 50 m, liste à relire, hors du catalogue public ; sinon rien. Reprendre la comparaison de noms de `opening.ts` sans la recopier.
- Identifiant : opaque et stable. Le catalogue précédent sert de registre : référence d'abord, puis nom et distance.
- `cellOf(lat, lng)` et `cellsFor(bbox)` : cases d'un degré.

## Lot 3 : import

Fichiers : `scripts/refuges-catalogue.mjs`, `scripts/lib/`, sorties `public/data/refuges/index.json` et `public/data/refuges/<case>.json`, `docs/refuges/rapport-import.md`, `docs/refuges/a-relire.json`.

- Une demande à la fois par instance, instances de `providers`, case redécoupée en quatre en cas de délai, réponses gardées dans `build/refuges-cache/` : une reprise ne redemande rien.
- Pays et région lus dans la même demande (`area` ISO 3166).
- Zones : Alpes (FR, MC, CH, LI, IT, DE, AT, SI) et Pyrénées (FR, ES, AD).
- `index.json` porte source, licence ODbL, attribution, date des données et compte par pays. Une case jamais lue y est nommée : une zone non lue n'est pas une zone vide.
- Rapport : comptes par pays et catégorie, champs manquants, fusions, à relire, rejets, ajouts et retraits depuis l'import précédent.

## Lot 4 : sources institutionnelles (recherche seulement)

Deux recherches, skill `verifier-une-source` : France, Monaco, Suisse, Liechtenstein, Italie dans `docs/refuges/sources-alpes-ouest.md` ; Allemagne, Autriche, Slovénie, Espagne, Andorre et sources européennes dans `docs/refuges/sources-alpes-est-pyrenees.md`. Le chef d'orchestre reporte la synthèse dans `docs/sources-et-licences.md`. Une source permise se branche dans un lot suivant, une par PR.

## Fini quand

Types, lint, tests, build et budget de poids verts ; toutes les cases lues ou nommées ; un échantillon par pays comparé à la source ; relecture indépendante faite.
