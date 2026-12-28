# Espaces protégés des Pyrénées espagnoles (lot 34)

Ajoute au bloc « Zones protégées » les parcs, réserves et monuments naturels de Navarre, d'Aragon et de Catalogne.
Licences et dates de lecture : `docs/sources-et-licences.md`.

## Données

Le jeu national (MITECO, ENP 2025) pèse 66 Mo compressé : il est préparé une fois par `scripts/espaces-espagne.mjs`
et servi par AlpiSafe (`public/zones/pyrenees-espagne.json`). Il n'est chargé qu'après « Chercher les zones », et
seulement si le rectangle de la trace atteint l'emprise. Rien de la trace n'est envoyé.

- **Emprise** : de -2,55 (limite ouest de la Navarre) à 3,35 de longitude. Un espace est gardé s'il atteint le 42e
  parallèle, et alors gardé entier : certains descendent un peu plus bas, et l'emprise qui déclenche la lecture va
  jusqu'à 41,9 pour les contenir. Restent au sud : Montseny, Montserrat, Moncayo, et en Navarre le Soto del
  Quebrado et le Roble de Santa Isabel.
- **Espaces gardés** : appellations commençant par « Parque Nacional », « Parque Natural », « Parque Regional »,
  « Reserva Natural », « Reserva Integral », « Monumento Natural » ou « Paraje Natural de Interés Nacional ».
  Écartés : paysages protégés, zones périphériques, enclaves naturelles, Natura 2000, PEIN.
- **Contours** : simplifiés à 20 m, reprojetés de l'EPSG:25830, arrondis à 5 décimales. Un contour que la simplification ferait se
  croiser est simplifié moins fort ; le script échoue s'il en reste un.
- **Navarre** : le lien IDENA vers le texte de déclaration s'ajoute à la ligne MITECO de même code de site. Un seul
  espace, une seule ligne. Les réserves IDENA absentes de MITECO ne sont pas ajoutées.

## À l'écran

Même liste que les autres pays : nom, type, appellation telle qu'écrite par la source. Sur chaque ligne espagnole :
les règles d'accès ne sont pas dans ces données. Sous la liste, une fois : ce qui peut être limité dans ces espaces.
Au détail : source et CC BY 4.0, date des données (décembre 2025), communauté, avertissement du ministère sur la
délimitation, simplification de 20 m et date de préparation. Le lien ouvre le texte de déclaration en Navarre (avec
la réserve qu'il a pu être modifié), sinon la page du jeu : les données ne donnent aucun lien vers un gestionnaire.
L'appellation entre dans le nom accessible des boutons (deux « Cap de Norfeu »). Une trace qui passe au sud du
42e parallèle ou à l'ouest de la Navarre est dite en partie non examinée.

Un fichier qui ne charge pas, vide ou illisible est un échec, jamais « aucune zone ».

## Synthèse de sortie

« Espagne » n'est tenue pour lue que si tout le tracé tient au nord du 42e parallèle entre -2,55 et 3,35, passe par
la Navarre, l'Aragon ou la Catalogne, et n'a aucun point regardé à moins de 2 km du Pays basque ou de La Rioja
(zones ajoutées à `limites-administratives.json`, Natural Earth). Sinon la rubrique reste partielle et nomme
« Pyrénées espagnoles ».

## Mise à jour

Un millésime par an : télécharger le nouveau jeu, relancer le script, changer `dataDate` dans le script et la page
Sources.
