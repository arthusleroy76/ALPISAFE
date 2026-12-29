# Politique de sécurité du produit (brouillon du 4/12/2026)

**Statut : brouillon d'ingénierie, non relu par un juriste ni validé par la personne.** Il décrit ce que le produit fait aujourd'hui et les règles à tenir pour chaque ajout. Les choix réglementaires sont à confirmer avant toute mise en public (cahier des charges §16).

## Principe
AlpiSafe aide à **préparer** une sortie. Il ne remplace ni l'expérience, ni la formation, ni un guide, ni les bulletins officiels, ni les décisions prises sur le terrain. Ce n'est ni un SOS, ni un système de localisation, ni un détecteur de victimes ; en urgence en Europe : 112.

## Règles tenues dans le produit (vérifiées par des tests)
1. **Jamais de verdict.** Aucun écran, aucune fiche ne dit « sûr », « prêt », « complet », « OK », « feu vert », « sac trop lourd ». Des tests e2e cherchent ces mots dans les écrans de préparation, de météo, de sac et d'étapes.
2. **Des états nommés, jamais mélangés** : *du fichier* (saisi par la personne), *calculé* (par AlpiSafe, avec sa méthode), *estimé* (règle de marche, à 5 minutes près), *à vérifier* (donnée absente ou ancienne). Depuis le 27/12/2026, pour les données extérieures (avis de l'expert montagne) : *bulletin officiel de <service>* (zone, validité, lien), *mesuré à <station>* (altitude, heure, distance), *prévu par <modèle>* (maille, heure du calcul), *prévu de X à Y selon les scénarios du modèle* (nombre de membres, jamais un pourcentage), *vu par satellite le <date>* (part masquée par les nuages), *signalé par un usager, non vérifié* (date, lieu, altitude, orientation). Une donnée absente reste absente.
3. **Rien n'est comblé.** Un bulletin d'avalanche expiré, absent ou hors zone n'affiche aucun degré ; une altitude manquante n'est pas inventée ; une ligne de sac sans poids ne compte pour rien.
4. **Le degré d'un bulletin vaut pour une zone, pas pour une pente.** Il s'affiche en toutes lettres, avec le lien du service officiel. Depuis le 23/12/2026, à la demande de la personne, son pictogramme prend une teinte à partir du degré 2 (jaune, orange, rouge, rouge sombre). Le degré 1 reste neutre : jamais de vert, ce n'est pas un feu vert. Ces teintes ne servent qu'au degré d'un bulletin ; la pente calculée n'est jamais présentée comme un danger d'avalanche.
5. **Les couleurs ne disent pas « sûr »** : vert, jaune, orange et rouge ne colorent jamais une trace ; la sauge du site ne marque jamais un état.
6. **Aucun conseil de sécurité écrit par l'application.** La checklist est écrite par la personne ; les listes d'éditeurs ne sont que des liens. Pas de recommandation influencée par un intérêt commercial. Une exception, acceptée par la personne le 26/12/2026 : la page `/fr/programme` dit à un proche d'appeler les secours quand l'heure de retour prévue est passée et que la personne ne répond pas, avec les numéros par pays, leurs sources et leur date de lecture. Aucun délai d'attente n'y est écrit. Une seconde exception, demandée par la personne le 28/12/2026 : les fiches « Dangers à regarder » (étape Conditions) donnent pour chaque danger la prévention, la protection et la conduite à tenir, toujours d'après un éditeur nommé, avec lien et date de lecture. Elles ne notent rien et ne concluent rien ; la liste se dit non complète. Une phrase non sourcée n'y entre pas. AlpiSafe peut y ajouter une limite (« un casque ne protège pas contre un gros bloc »), jamais un conseil : on retire un conseil non sourcé, on garde une limite. Ces textes restent à relire par une personne formée. Une troisième exception, ajoutée avec le lot 69 et acceptée par la personne le 29/12/2026, avant la relecture par une personne formée, qui reste à faire : la fiche de secours (étape Relire) dit quoi faire avant d'appeler, quoi dire à l'appel, quoi faire sans réseau et à l'arrivée de l'hélicoptère, chaque phrase avec ses éditeurs, leurs liens et leur date de lecture, d'après les avis de l'expert montagne des 28 et 29/12/2026. Le message au proche porte aussi une consigne : « À partir de {quand}, si tu n'as pas de nouvelles et que tu n'arrives pas à me joindre, appelle les secours. {numéros} », et à l'étranger : « Si tu n'es pas dans le pays de la sortie, compose le 112 et dis où elle a lieu. » Aucun délai d'attente n'y est ajouté : aucune source n'en donne. Elle ne promet ni réseau, ni appel, ni message remis, ni position transmise, ni délai.
7. **Le contrôle DVA, pelle et sonde est une déclaration manuelle** par participant, jamais un contrôle électronique.
8. **Source visible** pour chaque donnée externe (licence, date, lien), et mention « illustratif, pas un itinéraire » sur le fil rouge de l'accueil.

## À tenir pour chaque nouvelle fonction
- Écrire d'abord ce que la fonction ne dit pas, et le tester.
- Distinguer source officielle, contribution (refuges.info, OpenStreetMap), calcul et annonce.
- Panne ou donnée périmée : dire l'indisponibilité ou proposer le repli, jamais une valeur par défaut.
- Aucune fixture fictive présentée comme réelle ; les données de test sont marquées « fictives ».

## Marketplace (non ouverte)
Catégories autorisées, restreintes et interdites à écrire avant l'ouverture (voir `moderation-policy.md` à créer). Les équipements de protection et de secours sensibles dont l'état ou la provenance ne peuvent pas être établis sont bloqués par défaut ; aucune certification ni compatibilité n'est attribuée d'après une photo, un âge déclaré ou une facture.

## Suivi GPS (non construit)
À définir avant le sprint 4 : ce que voient les proches, révocation d'un lien, message quand les positions s'arrêtent (« heure de la dernière position reçue »), jamais « tout va bien ».

## Décisions à prendre par la personne
- Qui relit ce texte (juriste, guide, club) avant l'ouverture publique.
- Texte exact des limites affichées sur Sécurité (aujourd'hui provisoire).
- Procédure de signalement d'une erreur de données (adresse de contact, délai de réponse).
