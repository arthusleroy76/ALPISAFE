# Bulletin d'avalanche de Météo-France (BRA) — conception courte

Demande (9/12/2026) : continuer le prompt maître (§6 Avalanches, sprint 3) ; « Oui, je crée la clé » pour le bulletin français.

## Pourquoi
La personne prépare surtout des sorties dans les Alpes françaises ; seul le bulletin suisse (SLF) est branché. Le BRA de Météo-France est le bulletin officiel de ces massifs.

## Faits vérifiés (9/12)
- Licence : **Licence Ouverte / Open Licence 2.0** (Etalab), fiche data.gouv.fr « Bulletin d'estimation du risque d'avalanche » (Météo-France). Réutilisation libre avec mention de la source et de la date de mise à jour.
- Accès temps réel : API « DonneesPubliquesBRA » du portail des API de Météo-France, **avec authentification** (compte et clé créés par la personne, gratuits d'après le portail ; à confirmer à la création).
- Format : notice « Descriptif technique des informations du bulletin avalanche », version du 26/10/2023 : un XML par massif (`BULLETINS_NEIGE_AVALANCHE`), 36 massifs (Alpes, Corse, Pyrénées dont Andorre), identifiants en annexe. Diffusion de début novembre à fin mai, vers 16 h, valable en général jusqu'au lendemain 18 h.
- Non vérifié tant que la clé n'existe pas : adresses exactes des points d'accès, nom de l'en-tête de clé, quotas. Tout est réglable par variables ; l'essai réel se fait avec la clé.

## Approches
1. **Massif choisi par la personne dans une liste (retenue pour ce lot)** : aucun risque d'attribuer à un point le bulletin d'un autre massif. La liste vient de l'annexe de la notice.
2. Massif déduit du point choisi : demande les contours des massifs (le portail en publierait, non vérifié). À ajouter après l'essai réel si les contours sont là et sous la même licence ; jusqu'ici, rien n'est deviné.
3. Images PNG du bulletin : écartées (lourdes, et le texte suffit à ce lot).

## Ce qui est construit
- `src/domain/avalanche/bra.ts` : lecture du XML (massif, dates de rédaction, diffusion, validité, amendement ; risque 1 et 2 avec altitude limite ou zone, évolution, risque maxi, commentaire ; tendance J+2 ; orientations les plus dangereuses ; avis « fort / très fort risque » ; situations avalancheuses typiques ; texte de synthèse et de stabilité). Rien n'est complété : un champ absent reste absent. Liste des massifs de l'annexe.
- Relais serveur `/api/avalanche/fr?massif=<id>` : clé secrète `METEOFRANCE_API_KEY` (jamais `NEXT_PUBLIC_`), une demande au plus par massif et par dix minutes (une minute après un échec), aucune coordonnée envoyée. Sans clé : la partie française n'existe pas (pas de bouton factice).
- Onglet Météo : sous le bulletin suisse, « Bulletin Météo-France » : choix du massif, puis le bulletin ; état expiré ou hors saison dit tel quel ; mention « le niveau est régional, pas celui d'une pente » ; lien vers le bulletin officiel ; source « Météo-France, Licence Ouverte 2.0 » avec la date de diffusion.

## Garde-fous
Jamais de verdict ni de vert ; un bulletin manquant ou expiré n'est pas comblé ; le niveau n'est pas projeté sur la carte ; tests d'abord ; e2e sans réseau réel.
