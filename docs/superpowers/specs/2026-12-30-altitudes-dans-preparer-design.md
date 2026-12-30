# Altitudes du relief dans Préparer (30/12/2026)

## Besoin
Une trace importée sans altitude restait sans profil ni horaire dans `/fr/preparer`. Comparer une trace au relief n'était possible que sur `/fr/carte/outils`, qui ne change pas.

## Écran
Étape Lieu et date, avec la trace : bouton « Comparer avec le relief » sous le profil, ou sous les chiffres quand la trace n'a pas d'altitude. Sur téléphone, il suit le profil sous la carte. Le bouton n'apparaît que si le relief est branché et que la trace a d'autres altitudes à lui opposer (les mêmes conditions que sur l'ancienne carte). Avant le clic, ni le code du bloc ni le relief ne sont demandés par la comparaison. Le bloc est celui de l'ancienne carte (`ReliefCompare`) ; son bouton est dans `TrackCompare`, chargé avec la trace.

## Données
`withAltitudes` (`logique/parcours/altitudes.ts`, à part pour ne pas peser sur `/fr/sorties`) remplace le texte de la trace par le même tracé avec d'autres altitudes, seulement si la trace de la sortie est encore celle qui a été comparée. `trackStamp` ne change pas : ce qui était rangé sous l'ancienne empreinte est reporté.

- Reporté : points de décision de la trace, heures comparées après la sortie, zones des numéros de secours. Si une décision ou une heure occupe déjà la place sous la nouvelle empreinte, les deux échangent leurs empreintes : celle affichée reste attachée, l'autre reste visible sans point.
- Inchangé : points de passage, nuits, départs, variante, demi-tour, lieu, titre. Le rappel d'une sortie faite sur la même trace compare les tracés sans leurs altitudes du relief.
- Deux fenêtres : la fusion (`merge.ts`) compare les traces sans le bloc relief. Changer d'altitudes n'est pas changer de trace ; les trois versions passent sous l'empreinte gardée (`restamp.ts`) avant d'être fusionnées.
- À relire : repli (heures limites et points de décision), valeurs au point haut, terrain lu sous la trace et zones de bulletin, décision finale. Rien n'est effacé : revenir aux altitudes du fichier les rend. Une coche « Vérifié par toi » retirée n'est pas remise.

Pendant la relecture du nouveau texte, `useTrackRead` garde la lecture précédente : le bloc, le profil et la ligne sur la carte ne se démontent pas. Le choix coché se lit dans le texte, pas dans cette lecture en retard.

## Textes
Sans altitude dans la trace : le bouton dit « Lire les altitudes du relief », le bloc prévient que le relief n'est lu qu'aux points de la trace, et « Altitudes du fichier » annonce qu'il n'y a ni profil, ni dénivelé, ni horaire. La fin de la phrase sur le choix dépend de l'écran : « Préparer » enregistre seul et renvoie à l'étape Repli.

## Poids
`/fr/sorties` passe de 299,7 à 215 Ko : son pied de page ne précharge plus « Préparer ». `/fr/hors-ligne` passe de 260,1 à 260,4 Ko pour un plafond de 260 arrondi (échec à 260,5) : la fusion y est embarquée, tout ajout à `merge.ts` compte.
