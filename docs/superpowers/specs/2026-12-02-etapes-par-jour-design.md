# Étapes par jour (note courte)

Date : 2 décembre 2026. Suite du sprint 2 (« reste : étapes par jour »).

**But** : sur une sortie de plusieurs jours, voir chaque journée : où elle finit, sa distance, sa montée, sa durée estimée.
**Conception** : la personne coche, parmi ses points de passage, où elle dort (au plus jours moins un) ; `buildStages` coupe la feuille de route à ces points, dans l'ordre du parcours, avec les cumuls déjà calculés (`stages.ts`). Une donnée absente reste absente (« non estimée »). `toggleNight` refuse une nuit de trop sans corriger en silence ; `readNights` écarte les points disparus. Enregistré avec la sortie (`nights`) ; section « Étapes par jour » dans la fiche.
**Contre-objectifs** : aucun verdict ; le texte dit que le repos, la fatigue d'un jour sur l'autre, la neige et l'altitude ne sont pas comptés. Aucune heure de passage sur plusieurs jours : seulement des durées.
**Mes appels** : cases à cocher plutôt qu'une liste ordonnée de menus (l'ordre du parcours fait foi) ; pas d'heure de départ par jour dans ce lot.
**Pas fait** : hébergement par nuit.

## Heure de départ par jour (4/12)
Une heure « HH:MM » par journée, saisie sous le tableau des étapes (`dayStarts`, enregistrée avec la sortie, relue sans planter si elle est abîmée) ; l'arrivée de chaque jour vaut départ + durée estimée, arrondie à 5 minutes (`stageClock`, `passageTime`). Sans départ ou sans durée : « départ non noté » ou « non estimée », rien n'est deviné ; au-delà de minuit : « (après minuit) ». Dans la fiche : colonnes « Départ noté » et « Arrivée estimée ». L'heure de départ du jour unique (réglage de l'horaire) reste séparée, sans valeur par défaut reprise. Le texte dit que l'arrivée n'est pas une heure à tenir.
