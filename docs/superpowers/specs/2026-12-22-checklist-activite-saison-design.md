# Checklist par activité et saison (22/12/2026)

## Intention

Lot 13 du suivi du questionnaire (besoin « checklist », 25 % des répondants, `docs/analyse-questionnaire-2026-12.md` sections 1.3, 1.7, 2 et 7) : les répondants disent oublier du matériel. La checklist existante part d'une page vide. On ajoute un rappel court, par activité et par saison, qui s'ajoute à la checklist sans la remplacer.

## Objectifs, non-objectifs

- Objectif : une base commune plus des lignes propres à l'activité et à la saison, au-dessus de la checklist, dans l'étape Équipe.
- Non-objectifs : liste complète, liste obligatoire, copie d'une liste du CAS, de la FFRandonnée ou de la FFME (accords écrits toujours attendus), verdict de préparation.
- Anti-objectif : laisser croire qu'AlpiSafe sait ce qu'il faut emporter. Le texte dit que le rappel ne remplace ni le jugement de la personne ni les consignes de son club ou de son guide.

## Approches

1. Bloc « Rappel par activité et saison » à part, avec ses cases gardées dans le navigateur, et un bouton qui ajoute les lignes à la checklist de la sortie (retenue : la checklist de la sortie reste celle de la personne, seule reprise dans la fiche).
2. Remplir d'office la checklist à l'ouverture : écartée, ce serait écrire à la place de la personne.
3. Étendre les modèles existants : écartée, ils ne contiennent que ce que la personne a écrit.

## Conception

- `src/domain/outing/reminder.ts` : lignes par identifiant stable (`BASE`, `BY_ACTIVITY`, `BY_SEASON`), `reminderLines`, `showsAvalanche`, `seasonOfDate`, `toggleTicked`, `parseTicked`, `addReminder`. Textes dans `fr.reminder` (`src/i18n/fr.ts`), écrits avec nos mots.
- Activités : celles de `ACTIVITIES` (randonnée, alpinisme, ski, escalade, via ferrata). Saisons : hiver (décembre à février), printemps (mars à mai), été et automne (juin à novembre) ; bornes de convenance, modifiables dans le sélecteur.
- Activité tirée de la cotation de la sortie, saison tirée de la date ; tant que la personne ne change rien ici, le bloc suit la sortie (et le dit). Sans activité : base commune seulement.
- DVA, pelle et sonde (« et savoir s’en servir ») : ski toujours, randonnée l'hiver, alpinisme l'hiver et au printemps.
- Cases cochées : clé `alpisafe.rappel-checklist`, identifiants cochés, `useStoredValue` (localStorage dans un try/catch, mémoire de secours, alerte si le stockage refuse). Une case cochée dans la base commune le reste d'une activité à l'autre.
- Bouton « Ajouter à ma checklist » : ajoute les lignes manquantes, décochées, sans doublon ni retrait. Elles entrent alors dans la fiche, enregistrée ou exportée, comme n'importe quelle ligne.
- Page outil `/fr/outils/sac-et-checklist` : puces mises à jour, phrase « aucune liste » remplacée.

## Limites connues

- Raquettes et cascade de glace ne sont pas des activités de la cotation (`ACTIVITIES`) : ajoutées le 22/12 au rappel seulement (`REMINDER_ACTIVITIES`), avec leurs lignes et DVA, pelle et sonde (raquettes l’hiver et au printemps, cascade toujours). Leurs échelles restent à vérifier avant de les ajouter à la cotation.
- Les cases du rappel ne sont pas dans la fiche (elles sont sur l'appareil) ; seules les lignes ajoutées à la checklist le sont. Pas de vue d'impression du rappel seul.
- Contenu à relire par la personne : AlpiSafe ne garantit pas que le rappel couvre une activité donnée.
