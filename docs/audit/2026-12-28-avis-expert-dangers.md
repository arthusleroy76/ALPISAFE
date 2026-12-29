# Avis « Dangers à regarder » (site) — sources lues le 28/12/2026

## À trancher avant de coder

1. **Conflit avec `docs/safety-policy.md`, règle 6** (« Aucun conseil de sécurité écrit par l'application »). Prévention, protection et conduite à tenir sont des conseils. **À corriger** : il te faut une nouvelle exception explicite, datée dans le document. Affiche alors chaque bloc avec « D'après <éditeur> », lien et date de lecture.
2. **Rappel matériel** (`src/features/preparation-sorties/logique/sortie/reminder.ts`) : `showsAvalanche` ne montre rien en alpinisme de juin à novembre, ni en randonnée au printemps. **À corriger** : le risque existe aussi l'été après le mauvais temps [S5][S1]. Dans le doute, montre.
3. **Glaciers** : le site n'a que la Suisse et le Haut-Adige. La Mer de Glace n'a aucun contour dans `suisse-2023.geojson`, alors qu'elle tombe dans le rectangle suisse (vérifié). Le module ne doit jamais dire « pas de glacier ».
4. **Pentes** : `aspectsUnderTrack` lit un point tous les 100 m au moins et retient 25°. **À corriger** pour ce module : seuil 30°, points tous les 15 à 20 m, sinon un couloir court disparaît.

## 1. Table des dangers

Pratiques : Rd randonnée, Al alpinisme, Sk ski de randonnée, Es escalade, VF via ferrata. Périodes : H déc.-fév., P mars-mai, É juin-nov. Les affichages par défaut sont un choix éditorial, non sourcé. Dans le doute, montre.

### Avalanche de plaque
- **C'est** : Un bloc de neige cohérente se casse sur une couche fragile et glisse.
- **Favorise** : Neige fraîche, neige soufflée, couche fragile durable (semaines, mois), pente de 30° et plus, surcharge d'un passage.
- **Conséquences** : Ensevelissement, chocs, mort, même pour une petite coulée.
- **Avant et pendant** : Lis le bulletin : problèmes, altitudes, orientations. / Repère les pentes raides au-dessus et sous ta trace. / Dans un passage raide, engagez-vous un par un.
- **Protection** : DVA, pelle, sonde aident à dégager. Ils n'empêchent pas l'avalanche.
- **Si ça arrive** : Suis des yeux la personne. Alerte. Cherche tout de suite : yeux, oreilles, DVA, sonde. Sans réseau, cherche d'abord, alerte ensuite.
- Sources [S1][S2][S3] · Sk, Al, Rd : H, P ; Al : É aussi
- Verdict : **confirmé**.

### Avalanche de neige humide
- **C'est** : De la neige alourdie par l'eau part en plaque ou en coulée.
- **Favorise** : Pluie, redoux, fort soleil, absence de regel nocturne, première humidification en profondeur.
- **Conséquences** : Neige très dense, dépôts épais, ensevelissement.
- **Avant et pendant** : Pars tôt et rentre tôt. / Sur place, regarde si la surface a regelé. / Au réchauffement, évite les pentes raides et leurs zones d'arrivée.
- **Protection** : DVA, pelle, sonde : utiles après, sans effet sur le départ.
- **Si ça arrive** : Comme pour la plaque : repère le point de disparition, alerte, cherche immédiatement.
- Sources [S1][S2][S3] · Sk, Al, Rd : H, P ; Al : É
- Verdict : **confirmé**.

### Corniche
- **C'est** : Une avancée de neige, façonnée par le vent, en surplomb d'une arête.
- **Favorise** : Vent sur une crête. Fragile pendant sa formation, au soleil ou au redoux.
- **Conséquences** : Chute dans le vide, déclenchement d'une avalanche dessous.
- **Avant et pendant** : Reste loin en retrait du bord. / Ne t'arrête pas sous une corniche.
- **Protection** : La distance. Les sources lues ne citent aucun équipement.
- **Si ça arrive** : Ne t'approche pas du bord. Alerte. Si une avalanche est partie, cherche comme ci-dessus.
- Sources [S5][S13][S14] · Sk, Al, Rd : H, P ; Al : É
- Verdict : **confirmé** (conduite après rupture : déduite, **non vérifiable**).

### Crevasse
- **C'est** : Une fente du glacier, parfois cachée par un pont de neige.
- **Favorise** : Glacier enneigé, pont fragile, recul glaciaire, peu de neige en fin d'été.
- **Conséquences** : Chute profonde, blessures, froid, mort.
- **Avant et pendant** : Sur glacier, restez encordés, corde tendue. / Croise les crevasses, ne les longe pas. / Ne déchausse pas sans connaître le terrain.
- **Protection** : Corde et baudrier. En pente raide, la cordée peut être entraînée.
- **Si ça arrive** : Retiens la corde, ancre, alerte. Le mouflage s'apprend avant, avec une personne formée.
- Sources [S5][S6][S7] · Al : toutes ; Sk : H, P, É ; Rd : si la trace touche un contour
- Verdict : **confirmé**.

### Sérac
- **C'est** : Un bloc de glace d'un glacier qui peut s'écrouler à tout moment.
- **Favorise** : Glacier en rupture de pente. L'heure froide ne le rend pas prévisible.
- **Conséquences** : Écrasement, avalanche de glace loin en contrebas.
- **Avant et pendant** : Repère les séracs au-dessus de l'itinéraire. / Ne fais aucune pause dessous. / Réduis le temps passé dans leur axe.
- **Protection** : Casque : sans effet contre un gros bloc.
- **Si ça arrive** : Éloignez-vous de l'axe sans vous mettre en danger. Alerte.
- Sources [S5][S6] · Al, Sk : toutes
- Verdict : **confirmé** (« à tout moment » : [S5] ; limite du casque : déduite).

### Chute et glissade (neige dure, névé)
- **C'est** : Perdre pied sur neige dure, névé ou glace et glisser.
- **Favorise** : Neige regelée le matin ou à l'ombre, névé d'été, pente même modérée.
- **Conséquences** : Longue glissade, choc contre rochers, chute de barre.
- **Avant et pendant** : Demande l'état des névés avant de partir. / Apprends piolet et crampons avant d'en avoir besoin.
- **Protection** : Un piolet arrête bien mieux que des bâtons, avec de l'entraînement.
- **Si ça arrive** : Mets le groupe et la personne hors du danger immédiat. Alerte. Couvre-la et surveille-la.
- Sources [S5][S9][S22] · toutes pratiques en montagne : toutes périodes
- Verdict : **confirmé** (« avec de l'entraînement » : déduit).

### Chute de hauteur en rocher
- **C'est** : Tomber d'une paroi, d'une arête ou d'un passage exposé.
- **Favorise** : Fatigue, rythme soutenu, rocher mouillé, erreur de matériel ou d'assurage.
- **Conséquences** : Blessures graves, mort.
- **Avant et pendant** : Vérifiez mutuellement baudriers, casques, longes. / Encordez-vous en terrain exposé, après formation. / En cas de doute, fais demi-tour.
- **Protection** : Casque, corde, longe absorbante : les chocs contre la paroi restent possibles.
- **Si ça arrive** : Alerte. Ne déplace le blessé que s'il est en danger immédiat. Couvre-le.
- Sources [S7][S12][S22] · Al, Es, VF : toutes ; Rd alpine : toutes
- Verdict : **confirmé**. Pour la VF, écris aussi que l'absorbeur vaut pour 40 à 120 kg [S12], sans demander le poids.

### Chute de pierres
- **C'est** : Des pierres ou des blocs se détachent et dévalent.
- **Favorise** : Gel et dégel, isotherme anormalement haut, permafrost qui se réchauffe, personnes au-dessus.
- **Conséquences** : Choc à la tête ou au corps, chute.
- **Avant et pendant** : Renseigne-toi sur l'état de l'itinéraire. / Ne t'arrête pas sous un couloir. / Passe vite les zones exposées.
- **Protection** : Casque : il ne protège pas contre un gros bloc.
- **Si ça arrive** : Évite un second accident. Mets-vous à l'écart de l'axe. Alerte.
- Sources [S6][S7] · Al, Es, VF : toutes ; Rd, Sk : P, É
- Verdict : **confirmé** (personnes au-dessus et limite du casque : **non vérifiable** dans les sources lues).

### Orage et foudre
- **C'est** : Des décharges électriques, surtout sur les points hauts et dégagés.
- **Favorise** : Nuages d'orage, sommets, crêtes, terrain ouvert. Peut surgir brusquement.
- **Conséquences** : Arrêt respiratoire, brûlures, chute. Aussi grêle et froid.
- **Avant et pendant** : Lis la prévision et la vigilance. / Quitte crêtes et sommets au plus vite. / Éloigne-toi des objets métalliques.
- **Protection** : Accroupi, pieds joints, sans t'appuyer à une paroi. Ne protège pas totalement.
- **Si ça arrive** : Danger passé, secours d'abord aux personnes qui ne respirent plus. Ventilation, massage, défibrillateur. Alerte.
- Sources [S15][S16][S10] · toutes pratiques : P, É ; dès qu'un code d'orage apparaît
- Verdict : **confirmé**. Garde le casque et reste assuré en paroi [S16].

### Froid et hypothermie
- **C'est** : La température du corps baisse de façon involontaire.
- **Favorise** : Froid, vent, vêtements mouillés, immobilité, fatigue.
- **Conséquences** : Maladresse, confusion, somnolence, arrêt cardiaque possible. Gelures.
- **Avant et pendant** : Emporte couches, gants et bonnet de rechange. / Surveille frissons, maladresse, parole confuse dans le groupe.
- **Protection** : Vêtements secs, coupe-vent, couverture de survie ; isole aussi du sol.
- **Si ça arrive** : 112 ou 15. Abri, vêtements secs, tête couverte. Ne frotte pas, pas d'alcool, pas de chaleur directe. Manipule doucement.
- Sources [S17] · toutes pratiques : toutes périodes
- Verdict : **confirmé** (immobilité et fatigue : **non vérifiable** dans [S17]).

### Brouillard et désorientation
- **C'est** : La visibilité tombe et tu ne sais plus où tu es.
- **Favorise** : Air humide qui se refroidit, nuages sur le relief, neige sans repères, glacier.
- **Conséquences** : Égarement, chute de barre ou dans une crevasse, nuit dehors.
- **Avant et pendant** : Emporte carte, boussole, altimètre ou GPS. / Ne compte pas seulement sur ton téléphone. / Décide tôt de continuer ou de revenir.
- **Protection** : Trace hors ligne : dépend de la batterie et du signal GPS.
- **Si ça arrive** : Arrête-toi. Relève ta position. Reviens au dernier endroit reconnu si le chemin est connu. Sinon alerte.
- Sources [S6][S8][S10][S11] · toutes pratiques : toutes périodes
- Verdict : **confirmé**.

### Chaleur et déshydratation
- **C'est** : Le corps perd eau et sels, ou ne se refroidit plus.
- **Favorise** : Forte chaleur, exposition prolongée, effort, eau insuffisante.
- **Conséquences** : Épuisement, confusion, coup de chaleur mortel.
- **Avant et pendant** : Emporte de l'eau et bois régulièrement. / Repère les points d'eau sans compter sur eux.
- **Protection** : Couvre-chef, crème : ne remplacent ni eau ni ombre.
- **Si ça arrive** : Ombre, repos, boisson si la personne est consciente. Confusion ou perte de connaissance : 112 ou 15, rafraîchis sans attendre.
- Sources [S18][S8] · toutes pratiques : É ; P si chaud
- Verdict : **confirmé** (effort : déduit).

### Crue torrentielle et gué
- **C'est** : Un torrent monte brusquement et peut tout emporter.
- **Favorise** : Fonte au fil de la journée, fortes pluies, orage en altitude, lâchers de barrage.
- **Conséquences** : Emportement, noyade, retour coupé.
- **Avant et pendant** : Regarde aussi la météo en altitude. / Gué infranchissable : attends ou contourne. / Méfie-toi des ponts de neige sur l'eau.
- **Protection** : Aucun équipement cité. Renoncer à traverser.
- **Si ça arrive** : Éloigne-toi du lit. Alerte 112. N'entre pas dans le courant.
- Sources [S5][S9][S10] · Rd, Al, VF, Es : P, É
- Verdict : **confirmé** pour la prévention ; « si ça arrive » **non vérifiable** (aucune source lue).

### Fatigue et horaire dépassé
- **C'est** : Les forces ou le temps manquent pour finir la course prévue.
- **Favorise** : Rythme trop soutenu, course trop longue, départ tardif, groupe inégal.
- **Conséquences** : Chute, erreurs, nuit dehors, passages au mauvais moment.
- **Avant et pendant** : Fixe une heure de demi-tour avec une marge. / Règle le rythme sur la personne la plus lente. / Renonce si quelqu'un ne suit plus.
- **Protection** : Frontale et vêtements chauds : ils ne rendent pas les forces.
- **Si ça arrive** : Raccourcis ou redescends. Préviens ton contact. Si tu ne peux plus rentrer, alerte avant la nuit.
- Sources [S1][S7][S11] · toutes pratiques : toutes périodes
- Verdict : **confirmé** (« alerte avant la nuit » : **non vérifiable**).

## 2. Faits à mettre en face

| Danger | Fait honnête | Trompeur |
|---|---|---|
| Plaque | « Sous ta trace, environ 600 m à 30° ou plus (relief calculé), 2 400-2 900 m, versants N et NE. » Bulletin cité à côté, avec validité | « 0 pente dangereuse », « hors des orientations du bulletin » |
| Corniche, sérac | Aucune donnée : « AlpiSafe ne les repère pas » | Les déduire du relief ou d'un contour |
| Glissade, chute | Longueur sous la trace à 30° ou plus, altitudes. Sans verdict | Présenter 30° comme seuil de glissade |
| Pierres | Isotherme prévu, altitude des passages | Un niveau de risque |
| Crevasse | Voir glacier ci-dessous | « Pas de glacier » |
| Froid | Température, vent moyen, indice calculé | Calcul avec les rafales |
| Chaleur | Température maximale aux heures de passage | « Chaleur modérée » |
| Brouillard | Nébulosité basse prévue | La traduire en visibilité |
| Crue | Précipitations prévues, isotherme | « Gué franchissable » |
| Horaire | Heure estimée au point haut et au retour, coucher du soleil | « Tu as le temps » |

### Seuil de pente : **confirmé, 30°**
La plaque demande 30° ou plus, et la plupart partent entre 35 et 45° [S1]. 97 % des avalanches mortelles déclenchées par des skieurs partent à plus de 30° [S2]. La méthode suisse regarde la partie la plus raide sur environ 20 m × 20 m [S1].

La trace seule ne suffit pas. Au degré 2, [S1] regarde les abords de la trace ; au 3, toute la pente ; au 4, aussi la zone d'arrêt. Un départ à distance depuis le plat existe.

- Libellé sous le chiffre : « Les pentes au-dessus et autour ne sont pas comptées. Une avalanche peut venir de plus haut. »
- Si rien n'est relevé : « Aucun point à 30° ou plus relevé sous la trace. Le calcul ne regarde pas au-dessus. »
- Définis « portion » (longueur minimale, choix d'ingénierie) ou donne seulement une longueur.
- Ne reprends pas la règle « un degré plus bas hors orientations citées » : ce serait un verdict.

### Regel nocturne : **à corriger** si le mot « regel » sert de conclusion
- Affichable : « Nuit du X au Y, prévu par <modèle> à <altitude> : air de a à b °C, nébulosité c %, isotherme 0 °C de d à e m. »
- Sous le titre : « Ce n'est pas une observation du regel. Vérifie la surface sur place. »
- Base : un gel par ciel clair et froid donne une croûte portante ; après une nuit douce et couverte, le problème est souvent là dès le matin [S2].
- Limites : rien sur l'eau dans le manteau, la surface, le relief proche, les nuages hauts ou bas. Qu'une surface gèle avec un air un peu positif est **non vérifiable** ici.
- Interdit : « bon regel », « regel probable », seuil automatique.

### Heure de passage et neige humide : **confirmé** en juxtaposition
« Passage estimé vers 11 h 40 sur les portions raides E/SE (2 300-2 600 m) ; prévu à cette heure : +3 °C, pluie 0 mm. » Le problème varie avec l'orientation, l'altitude et l'heure [S1]. N'affiche aucune heure limite. Ne dis pas « au soleil » : l'ombre du relief n'est pas calculée.

### Orage : **confirmé** avec réserves
« Le modèle prévoit un orage à 15 h (code 95). Passage estimé au point haut : 13 h 40. » Codes 95, 96, 97, 99 ; la grêle (96, 99) n'est donnée que par certains modèles, dont ICON [S26]. L'absence de code ne dit pas qu'il n'y aura pas d'orage. Ajoute le lien vers la vigilance. Pas de « fenêtre » ni de « marge ».

### Indice de refroidissement éolien : **confirmé**
- W = 13,12 + 0,6215 T − 11,37 V^0,16 + 0,3965 T V^0,16 ; T en °C, V en km/h à 10 m [S23].
- Domaine : T ≤ 0 °C et V ≥ 5 km/h [S24]. Hors domaine, n'affiche rien.
- Météo-France dit l'utiliser sous 10 °C, sans publier la formule sur cette page [S25]. Que Météo-France emploie exactement cette formule : **non vérifiable**.
- Libellé : « Indice de refroidissement éolien (calculé, sans unité) ». Utilise le vent moyen, pas les rafales. Il ne tient compte ni de l'humidité ni du soleil.

### Glacier : **confirmé** pour la traversée seulement
- « Ta trace traverse un contour de glacier relevé en <année> (GLAMOS). Contour simplifié à 25 m. »
- Sans intersection, reprends le message existant : glaciers français, autrichiens et autres italiens non lus.
- En Suisse aussi, un contour absent ne dit pas « pas de neige ni de crevasse ».

## 3. Groupe

Critères par personne, facultatifs, « non renseigné » par défaut : plus grand dénivelé des 3 derniers mois (fenêtre : choix éditorial), cotation déjà faite, terrain exposé, piolet et crampons, encordement sur glacier, secours en crevasse, altitude maximale atteinte, entraînement DVA, rôle (trace, corde, alerte).

Règles de mise en regard (faits, jamais de moyenne ni de score) :

1. « La trace traverse un glacier ; 2 personnes sur 3 n'ont rien noté sur l'encordement. » Compétences requises [S5][S6].
2. Même chose pour le secours en crevasse : il s'apprend avant [S6].
3. Neige et pente de 30° : « DVA : entraînement non noté pour N. » Apprendre à s'en servir [S3].
4. Passages à 30° : « Piolet et crampons non notés pour N. » [S5][S9]
5. « Course : 1 400 m D+. Plus grand D+ noté par Alex : 900 m. » Endurance et capacités [S7][S11].
6. Cotation de la course à côté de la plus haute notée, même échelle seulement. Adapter au niveau technique [S3][S8].
7. Altitude du point haut à côté de l'altitude notée. Acclimatation [S5]. Aucun seuil.
8. Terrain exposé non noté pour N, si escalade, VF ou arête [S7][S12].
9. Rôle vide : « Personne n'est noté pour la trace hors ligne. » Communication et conduite du groupe [S1].
10. Effectif : « Tu pars seul » ou « 8 personnes ». À côté : « Le CAS cite 2 à 6 comme taille idéale » [S7].

Verdict : **confirmé** sur le principe. N'affiche jamais la phrase positive (« tout le monde a l'expérience ») : quand rien ne manque, liste seulement ce qui a été noté. « Non renseigné » ne veut pas dire « sans expérience ».

**À ne pas demander** : antécédents, traitements, allergies, poids, grossesse, vertige, mal des montagnes, groupe sanguin. La CNIL inclut la santé physique ou mentale [S27]. « Condition physique » et « fatigue du jour » risquent d'en relever (qualification **non vérifiable**, avis juridique). Retire-les ou laisse la fatigue à une question orale : « Comment ça va ce matin ? », non enregistrée. Ces critères sur des tiers ne doivent pas partir dans un partage.

## 4. Secours

**Fiche d'urgence** : massif, commune, sommet, itinéraire, variante ; départ, retour prévu, refuge ; effectif, noms, téléphones ; contact à prévenir ; couleurs des vêtements ; matériel (DVA, corde) [S19][S22]. Les données médicales restent sur papier, hors du site.

**Message d'alerte** [S19][S21][S22][S6] :
- Qui appelle, numéro.
- Où : massif, sommet, altitude, versant, coordonnées.
- Quoi, quand, activité.
- Combien de blessés, âge, conscients, respirent-ils, gestes faits.
- Vent, visibilité, câbles, falaises, dangers qui restent, hélicoptère posable ou non.
- Ne raccroche pas en premier [S6].

**Numéros**
- France : 112 (le ministère cite aussi le 18 [S19]).
- 114 : réservé aux personnes sourdes, sourdaveugles, malentendantes, aphasiques, par SMS ou application [S20]. **À corriger** : ne le présente jamais comme un repli général quand le réseau est faible.
- Suisse : 1414 ; Valais 144 ; 112 [S1][S21]. Le SMS au 1414 est exceptionnel et peut ne pas arriver [S21]. Le mémento [S6] écrit « Valais 114 » : erreur, ne le reprends pas.

Sans réseau : changer de place, sinon envoyer deux personnes [S6]. À l'hélicoptère : bras en Y, accroupi, rien qui vole [S22].

**Ne pas promettre** : couverture réseau, 112 sans réseau ou sans carte SIM, SMS remis, position transmise, délai ou venue de l'hélicoptère, appel par satellite.

## 5. Matériel

Présents : eau, frontale, trousse, couverture, téléphone et batterie, carte hors ligne, soleil, couches ; ski avec couteaux, casque ; alpinisme avec casque, baudrier, corde, piolet, crampons. La batterie et les couteaux ne manquent pas.

| Liste | Lignes manquantes | Portée | Verdict |
|---|---|---|---|
| Toutes | boussole et altimètre ; sifflet ; couteau [S11] | boussole au moins une par groupe ; autres individuels (répartition déduite) | confirmé |
| Neige, ski | DVA, pelle, sonde en 3 lignes [S1][S3] | individuel | confirmé |
| Ski | crampons selon la course ; moyen d'alerte satellite ; airbag en option [S1]. Piolet : ajouté par l'avis, le SLF [S1] ne cite que les crampons (corrigé le 29/12/2026) | individuel | confirmé, sauf le piolet |
| Glaciaire | baudrier, piolet, crampons, casque, gants [S6] | individuel | confirmé |
| Glaciaire | corde de 40 à 60 m [S6] | collectif | confirmé |
| Secours en crevasse | poulie autobloquante, bloqueur, cordelettes, 2 sangles, 2 broches, mousquetons [S6] | individuel | confirmé (source ancienne) |
| Rocheux | assureur/descendeur, mousquetons, sangles, autobloquant | individuel | non vérifiable (aucune liste fédérale lue) |
| Rocheux | coinceurs selon topo | collectif | non vérifiable |
| Neige/glace | broches selon l'itinéraire | collectif | non vérifiable |

Il faut une activité ou une case « glacier » : « alpinisme » mélange rocher et glace.

## 6. Formulations à interdire

« sûr », « sans danger », « pas de risque », « risque faible/élevé » venant d'AlpiSafe, « conditions favorables », « bon regel », « avant l'orage », « tu as le temps », « pente non avalancheuse », « hors zone dangereuse », « pas de glacier », « aucun danger détecté », « tu es protégé », « grâce au DVA tu… », « groupe adapté », « niveau suffisant », « tout le monde est équipé », « prêt », « complet », « OK », « feu vert », « le 112 passe partout », « les secours arrivent en … ». Aussi : coche verte, couleur d'état, score, pourcentage, liste vide lue comme « rien à signaler ».

Sous le titre du module : « Liste non complète. Un danger non affiché peut exister. »

## Non vérifié
- Aucun document ENSA/ENSM, ANENA propre ni liste FFCAM nationale lus.
- [S16] : résumé seulement, texte de 2005.
- Origine et précision du relief hors France : non contrôlées.
- « Si ça arrive » est en partie une synthèse : à faire relire par une personne formée avant publication.

## Sources (lues le 28/12/2026)
- S1 SLF et partenaires, *Caution Avalanches!*, 2022 : https://www.slf.ch/fileadmin/user_upload/SLF/Lawinen/Lawinenkunde_und_Praevention/KAT/20221218_Lawinenfolder_e-web.pdf
- S2 SLF, *Avalanche Bulletin Interpretation Guide*, nov. 2025 : https://www.slf.ch/files/user_upload/SLF/Lawinenbulletin_Schneesituation/Wissen_zum_Lawinenbulletin/Interpretationshilfe/Interpretationshilfe_EN.pdf
- S3 Météo-France, *Guide avalanche* 2025 : https://meteofrance.fr/sites/default/files/files/editorial/guide-avalanche-2025-meteo-france.pdf
- S5 La Chamoniarde, *Attention haute montagne*, sans date : https://www.chamoniarde.com/images/files/AHM-Fr-Brochure-100x150mm.pdf
- S6 La Chamoniarde, *Mémento sécurité montagne*, sans date (projet 2007-2013) : https://www.chamoniarde.com/images/files/MEMENTO-ecran-8mega.pdf
- S7 CAS, *Safety when mountaineering*, sans date : https://www.sac-cas.ch/en/training-and-safety/safety/safety-when-mountaineering/
- S8 CAS, *Safety when hiking*, sans date : https://www.sac-cas.ch/en/training-and-safety/safety/safety-when-hiking/
- S9 CAS, prudence en randonnée, 20/05/2021 : https://www.sac-cas.ch/fr/formation-et-securite/prudence-lors-des-randonnees-en-montagne-et-sur-les-itineraires-dacces-aux-cabanes-33163/
- S10 FFRandonnée, *Randonner en montagne*, 02/04/2025 : https://www.ffrandonnee.fr/randonner/ou-pratiquer/randonner-en-montagne
- S11 Ministère des Sports, *Mémento prévention été*, 2021 : https://www.sports.gouv.fr/sites/default/files/2023-07/m-mento-pr-vention-montagne-t-fr-6932_1.pdf
- S12 FFME, *Via ferrata, recommandations*, fichier du 20/09/2025 : https://www.ffme.fr/wp-content/uploads/2025/09/20250920-Via-Ferrata-Via-Corda-Recommandations-de-securite-et-de-pratique.pdf
- S13 SLF, corniches, 21/03/2023 : https://www.slf.ch/en/news/beautiful-but-dangerous-how-cornices-are-formed/
- S14 Avalanche Canada, *Cornices*, sans date : https://avysavvy.avalanche.ca/en-ca/cornices
- S15 Météo-France, orages, 24/08/2026 : https://meteofrance.com/comprendre-la-meteo/orages/orages-quels-dangers-et-comment-sen-proteger
- S16 ICAR/UIAA MedCom, foudre, 2005 : https://pubmed.ncbi.nlm.nih.gov/15919576/
- S17 Ameli, hypothermie, sans date : https://www.ameli.fr/assure/sante/themes/froid-pathologies-sante/hypothermie
- S18 Ameli, chaleur, sans date : https://www.ameli.fr/assure/sante/themes/canicule-chaleur/canicule-et-soins-urgents-epuisement-deshydratation-et-coup-de-chaleur
- S19 Ministère de l'Intérieur, montagne, 10/11/2026 : https://www.masecurite.interieur.gouv.fr/fr/actualites/montagne-toute-securite
- S20 Service-public, numéros d'urgence, vérifiée le 03/12/2026 : https://www.service-public.gouv.fr/particuliers/vosdroits/F33954
- S21 Rega, numéros, sans date : https://www.rega.ch/en/about-us/contact/emergency-numbers
- S22 CAF Saint-Étienne (FFCAM), livret médical, sans date : https://clubalpin-saint-etienne.ffcam.fr/csx/scripts/downloader2.php?filename=T004%2Ffichier%2Fd1%2Fd7%2F5bl2mbq36njs&mime=application%2Fpdf&originalname=CAF_Livret_m_dical_montagne.pdf
- S23 Environnement Canada, glossaire, 30/11/2026 : https://climat.meteo.gc.ca/glossary_f.html
- S24 Canada.ca, refroidissement éolien, 16/12/2025 : https://www.canada.ca/en/services/environment/weather/severeweather/wind-chill-index.html
- S25 Météo-France, température ressentie, 05/08/2026 : https://meteofrance.com/meteo-a-z/quest-ce-que-la-temperature-ressentie
- S26 Open-Meteo, documentation, sans date : https://open-meteo.com/en/docs
- S27 CNIL, donnée de santé, 08/01/2018 : https://www.cnil.fr/fr/quest-ce-ce-quune-donnee-de-sante
