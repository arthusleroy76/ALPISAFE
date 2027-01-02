# Téléphone et e-mail des refuges

## But

La fiche d'un refuge (`/fr/refuges?fiche=…`) donne de quoi le joindre, d'après OpenStreetMap (ODbL, source déjà branchée). Seul le contact du refuge est publié, jamais celui d'une personne. Aucun site `*.ffcam.fr` n'est lu ni recopié.

## Règles

- Catégorie `refuge` seulement. Cabane, abri et bivouac : rien, ni dans le cache ni sur la fiche.
- Balises lues : `phone`, `contact:phone`, `email`, `contact:email`, avec leur `check_date`. Les autres balises personnelles (`mobile`, `fax`, `operator:phone`, `whatsapp`, `telephone`, `tel`, `gsm`, `mail`, `phones`, `emails`, `sms`, `viber`, `telegram`, `signal`…), sans tenir compte de la casse, sont retirées ; les messageries seulement en clé entière ou après `contact:`. Aucun nom de gardien n'est lu.
- Le filtre passe au nettoyage, avant l'écriture du cache `build/refuges-cache/` : les valeurs refusées n'y entrent pas, seul leur nombre est noté (`contactHeld`). Le rapport d'import compte les publiés et les retenus sans en recopier aucun.
- Validité : 730 jours, comme le site du refuge. Au-delà, la fiche écrit « Dernière information ».
- Plusieurs numéros ou adresses : tous affichés, chacun avec sa source et sa date, sans dire qu'ils se contredisent ; chaque périmé dit « Dernière information ».
- Pas dans l'historique des changements : ni l'apparition au premier import, ni un remplacement (un numéro retiré ne doit pas être republié comme « ancienne valeur »).
- Absents : aucune ligne, et ils ne sont pas listés parmi les inconnus.

## Numéros

Liste blanche ; tout le reste est retenu. Un numéro sans indicatif, ou qui porte autre chose que des chiffres et de la ponctuation, est retenu. De même un numéro entier suivi d'une autre fin (« 0000 / 0001 », « 0000 - 0001 », « 00000-01 » dans un numéro écrit avec des espaces).

| Indicatif | Gardé | Retenu notamment |
|---|---|---|
| FR +33 | 9 chiffres commençant par 1 à 5, ou 9 | 6, 7, 08 |
| IT +39 | 0 suivi de 4 à 9 chiffres, le 0 restant après +39 ; après 03, 9 chiffres au plus en tout | 3 (mobiles), 0878, 03 de 10 chiffres et plus (un mobile avec un 0 en trop en a 10 ou 11) |
| CH +41 | zones 21 à 91 | 74 à 79 (mobiles), 51, 58, 8xx, 9xx |
| LI +423 | 7 chiffres des plages fixes | 6, 7, 8, 9 |
| AT +43 | 1 à 4, 5 (hors 50x, 51, 57, 59), 61x, 62x, 64x, 65x de zone, 662, 7 (hors 720, 780) | 650 à 699 mobiles, 8, 9 |
| DE +49 | 2 à 9 | 15 à 17 (mobiles), 18, 32, 700, 800, 900 |
| SI +386 | 8 chiffres des plages fixes | 30, 31, 40, 41, 51, 64 à 71, 59, 8 |
| ES +34 | 81 à 88, 91 à 98 | 6, 7, 90x |
| AD +376 | 6 chiffres commençant par 7 ou 8 | 3, 6, 1, 9 |

Source, lue le 2 janvier 2027 : plans de numérotation publics compilés par la bibliothèque libphonenumber de Google, fichier [`PhoneNumberMetadata.xml`](https://github.com/google/libphonenumber/blob/master/resources/PhoneNumberMetadata.xml) (aucune dépendance ajoutée ; les motifs ci-dessus sont plus étroits). Les textes des régulateurs (ARCEP, AGCOM, OFCOM, RTR, BNetzA, AKOS, CNMC) n'ont pas été relus directement. La liste des plages publiques est tenue par l'[UIT](https://www.itu.int/oth/T0202.aspx?parent=T0202).

Limites : un numéro fixe peut être renvoyé vers un mobile, ou être celui du domicile d'un gardien saisi par un contributeur ; les plages ne le disent pas. Les numéros non géographiques hors 09 français sont retenus par prudence.

## E-mails

La partie avant `@` est coupée en jetons aux `.`, `_`, `+`, `-` et aux chiffres. Chaque jeton doit être fait en entier de mots connus mis bout à bout : mot de fonction ou de lieu (info, contact, refuge, rifugio, hütte, cabane, capanna, koca, reservation, prenotazioni, office…), mot du nom du refuge, article ou préposition (de, du, la, del, am, zur, na…). Il en faut au moins un de fonction ou de lieu, ou un mot du nom d'au moins quatre lettres. Un jeton qui ne se décompose pas, une initiale comprise, fait retenir l'adresse. « ü » se lit « u » et « ue » (ö, ä de même).

Un composé en -hütte, -huette ou -haus vaut un mot de lieu s'il a au moins quatre lettres avant, les autres jetons restant connus : « neuhaus » et « schutte » sont retenus.

Limites : une adresse faite des mots du nom passe même quand ce nom est celui d'une personne (`jean.collet@` pour « Refuge Jean Collet ») ; un nom de famille long en -haus ou -hütte (Holzhaus) passe. Des adresses de refuges sont retenues à tort (mot étranger au nom, initiale).

## Écran

Dans « Réservation », sous les faits existants : « Téléphone du refuge » (`tel:`) et « E-mail du refuge » (`mailto:`), chacun avec « Relevé dans OpenStreetMap, il peut avoir changé. », la source et la date. Cible tactile de 44 px. « Nuit en refuge » de Préparer montre les mêmes lignes, quand elles existent, à côté du site du refuge.

## Import

Le cache d'avant ce lot n'a plus ces balises : un import `--neuf` est nécessaire pour les voir arriver.
