# Espaces protégés des Pyrénées espagnoles (lot 34)

Ajoute au bloc « Zones protégées » les parcs, réserves et monuments naturels de Navarre, d'Aragon et de Catalogne.
Licences et dates de lecture : `docs/sources-et-licences.md`.

## Données

Le jeu national (MITECO, ENP 2025) pèse 66 Mo compressé : il est préparé une fois par `scripts/espaces-espagne.mjs`
et servi par AlpiSafe (`public/zones/pyrenees-espagne.json`). Il n'est chargé qu'après « Chercher les zones », et
seulement si le rectangle de la trace atteint l'emprise. Rien de la trace n'est envoyé.

- **Emprise** : de -2 à 3,35 de longitude, de 42 à 43,35 de latitude. Elle prend les Pyrénées et leurs avant-monts
  (Montsec, Guara, Cadí) et laisse Montseny, Montserrat et Moncayo. Un espace qui la touche est gardé entier.
- **Espaces gardés** : appellations commençant par « Parque Nacional », « Parque Natural », « Parque Regional »,
  « Reserva Natural », « Reserva Integral » ou « Monumento Natural ». Écartés : paysages protégés, « Paraje
  Natural de Interés Nacional » de Catalogne, zones périphériques, enclaves naturelles, Natura 2000, PEIN.
- **Contours** : simplifiés à 20 m, reprojetés de l'EPSG:25830, arrondis à 5 décimales.
- **Navarre** : le lien IDENA vers le texte de déclaration s'ajoute à la ligne MITECO de même code de site. Un seul
  espace, une seule ligne. Les réserves IDENA absentes de MITECO ne sont pas ajoutées.

## À l'écran

Même liste que les autres pays : nom, type, appellation telle qu'écrite par la source. Sur chaque ligne espagnole :
aucune règle d'accès dans ces données. Au détail : source et CC BY 4.0, date des données (décembre 2025),
communauté, avertissement du ministère sur la délimitation, tolérance de 20 m et date de préparation. Le lien ouvre
le texte de déclaration en Navarre, sinon la page du jeu : les données ne donnent aucun lien vers un gestionnaire.

Un fichier qui ne charge pas, vide ou illisible est un échec, jamais « aucune zone ».

## Synthèse de sortie

« Espagne » n'est tenue pour lue que si tout le tracé tient dans l'emprise et passe par la Navarre, l'Aragon ou la
Catalogne. Sinon la rubrique reste partielle et nomme « Pyrénées espagnoles ».

## Mise à jour

Un millésime par an : télécharger le nouveau jeu, relancer le script, changer `dataDate` dans le script et la page
Sources.
