# Les nuits et le départ de chaque jour dans « Préparer »

31/12/2026. Jusqu’ici, ces deux saisies n’existaient que sur `/fr/carte/outils`, alors que Préparer les lisait.

## Choix

- **Place** : étape Repli, après les points de passage, parmi lesquels les nuits se choisissent. Seulement au-delà d’un jour.
- **Composant** : `StagesSection`, partagé avec l’ancienne carte. La propriété `prepare` change les textes et cache les durées tant qu’il manque des nuits : un trajet d’un bout à l’autre de la trace n’est pas une journée. L’ancienne carte ne la passe pas.
- **Départ du jour 1** : `timing.start` et `dayStarts[0]` désignent la même heure. `departure()` (`logique/sortie/departs.ts`) dit laquelle est utilisée ; écrire l’un ou l’autre champ de Préparer met les deux d’accord. Rien n’est réécrit à l’ouverture.
- **Coche de Repli et décision finale** : nuits et départs n’entrent pas dans leurs empreintes, ce qui ferait tomber celles des sorties déjà enregistrées. Le geste lui-même décoche Repli et marque la décision « à revoir » (`logique/parcours/nuits.ts`). Un changement fait sur l’ancienne carte n’est donc pas signalé.
- **Relire** : une ligne par jour quand les nuits découpent la trace, sinon ce qui manque. Les heures limites ne sont pas comparées, et c’est dit.
- **Deux fenêtres** : les départs se fusionnent jour par jour. Les nuits restent une liste entière : deux nuits cochées en même temps sur deux écrans n’en gardent qu’une.
- **Poids** : les textes de saisie (`fr-etapes-jour.ts`) sont à part de ceux de « Relire » (`fr-etapes-jour-relire.ts`), pour la page hors ligne.

Aucune source, dépendance ni migration.
