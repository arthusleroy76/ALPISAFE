# Suivre une sortie depuis « Mes sorties » (30/12/2026)

## But

Suivre les changements d'une sortie et lire ce qui a changé depuis `/fr/sorties`, sans passer par l'ancienne carte. Plan validé par la personne le 30/12/2026. Aucune source, aucun seuil, aucune tâche en arrière-plan ajoutés.

## Choix

- « Suivre les changements » est sous la prochaine sortie, celles à venir et celles sans date, quand la sortie a une trace lisible ou un lieu. Faite ou annulée : rien. Date passée encore suivie : « Ne plus suivre » seulement. Le détail (`AlertDetail`) est sous toute sortie suivie.
- « Voir » mène à `/fr/sorties?suivi=<id>` et prévient la liste par un événement quand elle est déjà à l'écran. L'ancienne adresse de la carte marche toujours.
- Point comparé : premier point de la trace, sinon le lieu de la préparation. Trace illisible : aucun repli sur le lieu (un autre point serait comparé sans que la sortie ait changé) ; l'écran le dit. Le massif Météo-France choisi reste suivi dans tous les cas.
- Les bulletins AINEVA et du Val d'Aran, arrivés dans les alertes le même jour, sont demandés pour ce même point, trace ou lieu.
- Une phrase à la fois dit le point comparé (textes relus par l'expert montagne le 30/12/2026).
- L'entrée garde `basis` (point arrondi à trois décimales, date). S'il change, tout l'ancien relevé est effacé, bulletins compris, avec l'alerte non lue ; l'instantané suivant ne déclenche rien et l'écran dit de quand il date. Une entrée sans `basis` le reçoit dès l'ouverture du site et reste comparée normalement, sauf si sa trace a disparu (son relevé ne vaut pas pour le lieu).
- Sous une sortie suivie de « Mes sorties », une phrase reste visible (le point comparé) ; le massif Météo-France, les réglages et ce qui part sont repliés. Quand une alerte est affichée, elle porte seule l'arrêt du suivi. L'ancienne carte garde sa présentation.
- Sans date, l'écran dit que la météo n'est pas comparée : aucune prévision n'est demandée.
- Les sorties sont relues dans IndexedDB avant chaque comparaison, et la réponse des sources est jetée si le suivi ou la sortie ont changé pendant l'attente.
- Le code des alertes se charge dès le premier suivi noté, sans attendre un rechargement.

## Écarté

- `useSearchParams` pour « Voir » : une limite `Suspense` de plus, et rien au second clic sur la même adresse.
- Retomber sur le lieu quand la trace est illisible.
- Refaire l'instantané à chaque modification de la sortie : seuls le point et la date changent ce qui est comparé.

## Limites

- Un changement de point ou de date est vu à la prochaine comparaison (ouverture du site, retour sur l'onglet, sortie modifiée sur une page ouverte). Ce qui a changé aux sources entre-temps n'est pas signalé.
- Une source en panne au moment du nouveau relevé repart de sa réponse suivante, 30 minutes plus tard au plus tôt : ce qui a changé entre les deux n'est pas signalé, et l'écran le dit.
- Hors ligne après une modification : l'ancienne alerte est retirée, le nouveau relevé attend le réseau, et la phrase « la comparaison repart » aussi.
- Sans date, ou avec une période, seuls les bulletins sont suivis.
- Essais en navigateur simulé seulement : pas de vrai téléphone, ni Safari, ni Firefox.
