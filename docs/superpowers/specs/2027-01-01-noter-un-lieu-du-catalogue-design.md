# Noter un lieu du catalogue dans une sortie

Plan validé par la personne le 01/01/2027. Suite du lot 7 de `2026-12-29-sortir-de-l-ancienne-carte-design.md`.

## Besoin

À l'étape Organisation, seuls les refuges trouvés sur refuges.info se notent dans la sortie. Le catalogue d'AlpiSafe compte 7 806 lieux, dont 1 867 portent un numéro refuges.info : les autres ne peuvent être que choisis pour la nuit.

Hors du lot : noter depuis la page `/fr/refuges`, où il faudrait d'abord choisir la sortie ; l'ancienne carte affiche ces lieux et les retire, sans bouton nouveau pour les noter.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **Recopier dans la liste `huts` (retenue)** | Lisible hors ligne et à l'impression ; aucune migration | Les informations vieillissent : le jour de la copie est affiché |
| Lire la fiche en direct | Toujours à jour | Hors ligne, il ne resterait parfois que le nom |
| Une seconde liste | Ne touche pas à l'existant | Deux listes à fusionner, à limiter et à afficher |

## Donnée enregistrée

Le champ `huts` et sa limite de 20 ne changent pas. Une entrée a l'une de ces deux formes, reconnue à son `id` :

- **refuges.info** : `id` numérique, exactement comme aujourd'hui.
- **catalogue** : `id` de la forme `STRUCTURE_ID` (`r` et douze chiffres hexadécimaux), mêmes champs, avec `state: null` et `link: null`, et `refugesInfo`, facultatif, le numéro refuges.info quand le catalogue le connaît.

Règles de lecture (`readHuts`) :

- une ancienne sortie se relit à l'identique ;
- une entrée du catalogue perd tout `state` et tout `link` lus : le lien se construit à partir de l'identifiant (`/fr/refuges?fiche=…`), il ne vient jamais du fichier ;
- un identifiant d'une autre forme est écarté.

Recopié depuis le catalogue : nom (ou « Cabane sans nom » et ses variantes), nature, altitude, capacité seulement si la fiche en donne une seule valeur lisible, jour de la copie. L'ouverture et le gardiennage ne sont pas recopiés : le catalogue ne donne pas la situation du jour. La ligne ne dit donc ni « ouvert », ni « fermé », ni « État inconnu » : elle renvoie à la fiche.

## Doublons

Un lieu est « déjà noté » s'il l'est sous son identifiant, ou sous son numéro refuges.info par l'autre source, dans les deux sens. L'écran le dit à la place du bouton. Deux écrans qui notent le même lieu chacun par une source gardent deux lignes : aucune n'est supprimée sans la personne.

## Écrans

- **« Refuges et abris autour du tracé » (ou « du lieu »)** : « Noter dans ma sortie » sur chaque lieu, sans nom compris, qu'une nuit soit prévue ou non. « Choisir » garde son sens et n'est pas modifié.
- **Bloc « Refuges et abris notés »** : recherche par nom dans le catalogue (`StructureSearch`), à côté de la recherche refuges.info. `points.json` (198 Ko compressé) n'est demandé qu'à l'ouverture de cette recherche. Catalogue coupé (`providers.catalogue`) : la recherche disparaît, les lieux déjà notés restent lisibles et se retirent.
- Après « Noter », le focus va sur « Noté dans ma sortie : nom », comme pour refuges.info. Liste pleine : même phrase qu'aujourd'hui. Fiche illisible : le dire et ne rien noter.
- **Relire, synthèse, fiche exportée, ancienne carte** : même liste, et un crédit par source présente, jamais celui d'une source absente.

## Licence

Le catalogue vient d'OpenStreetMap (ODbL 1.0) : « © les contributeurs d'OpenStreetMap », avec un lien vers la licence. Les fiches refuges.info gardent leur crédit CC BY-SA 2.0. Aucune source nouvelle. Les informations des organismes publics ne sont pas recopiées.

## Limite connue

Un onglet resté ouvert sur une version du site antérieure à ce lot ne connaît pas les identifiants du catalogue : s'il enregistre la même sortie, il efface ces entrées. Recharger la page l'évite. Aucune parade n'est possible dans du code déjà chargé.

## Étapes

1. Tests unitaires vus échouer, puis `logique/sortie/huts.ts` : formes, lecture, « déjà noté » dans les deux sens, limite, description, crédits ; `merge.ts` ; synthèse et fiche exportée.
2. Parcours vus échouer, puis les deux endroits où noter et les affichages.
3. Vérifications communes, budgets de poids sans les relever, écrans à 412, 768 et 1280 px en clair et en sombre.
4. Relecture indépendante, puis PR. Fusion sur accord de la personne.
