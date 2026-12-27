# Feuille de route des évolutions

Rédigée le 25/12/2026 à partir du [prompt maître évolué](prompt-maitre-evolue.md). Rien n'est développé dans ce document. L'ordre à l'intérieur de chaque groupe est une proposition.

Le détail quotidien reste dans [`reste-a-faire.md`](../reste-a-faire.md), les dates dans [`feuille-de-route-calendrier.md`](../feuille-de-route-calendrier.md), les démarches dans [`demandes-en-attente.md`](../demandes-en-attente.md).

## À corriger

| # | Besoin | Module | Terminé quand |
|---|---|---|---|
| 1 | Quatre interrupteurs de fournisseurs sont lus par `createProviders` mais pas transmis à l’application (les trois des couches IGN le sont depuis le 25/12/2026) : `NEXT_PUBLIC_SLF_SNOW_URL`, `NEXT_PUBLIC_MF_NIVO_URL`, `NEXT_PUBLIC_SWISS_ZONES_URL`, `NEXT_PUBLIC_APICARTO_URL`. Les changer n'a donc pas d'effet dans l'application | `src/shared/providers/index.ts` | Un test échoue si une variable lue par `createProviders` manque dans l'objet `providers`, et chaque interrupteur coupe bien sa source |
| 2 | Ces variables, ainsi que `NEXT_PUBLIC_C2C_URL`, `NEXT_PUBLIC_OVERPASS_URL`, `NEXT_PUBLIC_DWD_WMS_URL`, `NEXT_PUBLIC_RAINVIEWER_URL`, `NEXT_PUBLIC_HUBEAU_URL` et `NEXT_PUBLIC_SW`, manquent dans `.env.example` | `.env.example` | Chaque variable `NEXT_PUBLIC_*` lue par le code y figure, avec son effet |
| 3 | (Suivi corrigé le 26/12/2026, reste `reste-a-faire.md`) Le suivi de l'enquête cite 51 réponses, l'analyse à jour en compte 53 | `docs/suivi-questionnaire.md`, `docs/reste-a-faire.md` | Les documents donnent le même nombre, ou disent à quelle date chacun correspond |

## À compléter

| # | Besoin | Module | Terminé quand |
|---|---|---|---|
| 4 | Essayer le parcours sur de vrais téléphones, clavier ouvert et réseau coupé compris | `src/features/preparation-sorties/`, `src/features/hors-ligne/` | Les quatre scénarios du § 24.8 sont joués sur un iPhone et un Android, avec les résultats notés dans `docs/plan-de-tests-par-profil.md` |
| 5 | Vérifier l'ordre des six pages avec des pratiquants | `src/features/preparation-sorties/` | Cinq personnes au moins ont fait le scénario principal sans aide, et les blocages sont listés |
| 6 | Essayer Skitour avec une vraie clé | `src/features/itineraires/` | Une recherche et une fiche réelles s'affichent avec leur attribution |
| 7 | Passer aux offres compatibles avec une ouverture publique (Open-Meteo, hébergement) | `src/features/meteo-avalanches/meteo/`, `src/shared/providers/` | Les tarifs sont notés dans `docs/sources-et-licences.md`, ta décision est prise, et aucune clé n'apparaît dans le navigateur |
| 8 | Décider l'ouverture des comptes | `src/features/comptes/`, `supabase/` | Offre, contrat de traitement des données et page de confidentialité sont validés ; inscription, suppression et cloisonnement sont vérifiés |
| 9 | Essayer le partage GPS en conditions réelles | `src/features/partage-gps/` | Trois appareils sont testés : coupure réseau, écran verrouillé, expiration et révocation, sans point inventé. Dépend du n° 8 |
| 10 | Obtenir une réponse de camptocamp sur les dates des retours | `src/features/itineraires/` | La réponse écrite est notée dans `docs/sources-et-licences.md`, et l'affichage la respecte |

## À envisager plus tard

| # | Besoin | Module | Terminé quand |
|---|---|---|---|
| 11 | Publier les résultats agrégés de l'enquête | `src/features/resultats-questionnaire/`, à créer avec sa route dans `src/app/[lang]/` | La page donne les chiffres de l'analyse, l'échantillon et ses biais, sans donnée personnelle |
| 12 | Étendre les bulletins d'avalanche | `src/features/meteo-avalanches/avalanches/` | Pour chaque pays ajouté, la licence est vérifiée, et la zone, la validité et le lien officiel sont affichés |
| 13 | Lien de lecture d'une sortie pour le groupe, qu'on peut éteindre (version sans compte faite le 26/12/2026) | `src/features/comptes/`, `src/features/preparation-sorties/` | Un lien privé s'ouvre sans compte, s'éteint à la demande et n'apparaît dans aucun index. Dépend du n° 8 |
| 14 | Alertes par e-mail | `src/features/alertes/` | Une republication de bulletin envoie un seul message, avec désinscription en un clic. Dépend du n° 8 |
| 15 | Marketplace, sans paiement | `src/features/marketplace/`, à créer | Publier, filtrer et retirer une annonce de test fonctionne ; un autre compte ne peut pas la modifier. Dépend du n° 8 et de la politique de modération |
| 16 | Retours de terrain datés et modérés | `src/features/communaute/`, à créer | Un retour montre sa date, son secteur et son statut, à part des données officielles. Dépend du n° 8 |
| 17 | Importer KML et FIT | `src/shared/gpx/` | Des fichiers d'exemple donnent la même trace que leur équivalent GPX |
| 18 | Découper `MapExplorer.tsx` | `src/features/carte/composants/` | Le comportement et les parcours de test ne changent pas, et chaque panneau se modifie dans son propre fichier |
