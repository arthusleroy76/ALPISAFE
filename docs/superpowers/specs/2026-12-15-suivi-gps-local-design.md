# Suivi GPS solo, gardé sur l'appareil (conception, 15/12/2026)

Demande (15/12/2026) : prompt maître §9, partie solo seulement (le partage en direct, le groupe et Garmin restent hors lot). Aucun partage, aucun serveur, aucune requête réseau nouvelle : tout reste sur l'appareil, dans l'onglet Trace de la carte.

## Ce que la personne voit
Dans l'onglet Trace, section **« Suivi GPS »**, repliée derrière « Limites du suivi » (budget de mots de l'onglet, voir `panneau.spec.ts`) :
- Sans trace en cours : bouton **« Enregistrer ma trace »**. La géolocalisation n'est demandée qu'à ce clic (`Permissions-Policy: geolocation=(self)`, posée seulement après ce geste).
- Pendant l'enregistrement : position actuelle sur la carte (repère rose, même encre que la trace), trace parcourue en trait plein, distance et durée, précision et âge du dernier point annoncés dans une zone `role="status"` toujours montée (vide quand il n'y a rien à dire). « Mettre en pause » / « Arrêter l'enregistrement ».
- Reprise interrompue (pause, signal perdu ou fermeture de la page) : la trace précédente reste affichée telle quelle, avec « Reprendre cette trace ? » et deux choix, « Reprendre » ou « Arrêter » — jamais de redémarrage silencieux.
- À l'arrêt : « Exporter en GPX », « Ouvrir comme trace » (confirmation si une trace est déjà ouverte dans l'onglet : elle serait remplacée, préparation comprise) et « Supprimer cette trace » (confirmation, comme les sorties enregistrées).
- États dits en clair, dans la même zone de statut : position refusée, position indisponible, navigateur sans géolocalisation, stockage plein ou refusé, trace illisible.
- Avertissement replié : ce n'est ni un SOS ni une détection d'accident ; écran verrouillé ou page en arrière-plan, le navigateur peut arrêter la mesure sans prévenir.

## Domaine (`src/domain/track/live.ts`)
État `{ status: "recording" | "paused" | "stopped", startedAt, segments }`. Un `LiveSegment` est une liste de points `{ lat, lon, ele, accuracyM, time }` ; une coupure (pause explicite, signal perdu au-delà du seuil, ou rechargement) commence toujours un nouveau segment, jamais raccordé.

Seuils, en constantes testées (`LIVE_TRACK_LIMITS`) :
- `maxAccuracyM` (50 m) : un point moins précis est écarté (`evaluatePoint` → `"accuracy"`).
- `minMoveM` (3 m) : un point à moins de 3 m du dernier accepté est écarté (`"too-close"`).
- `maxGapMs` (2 min) : au-delà, entre deux points acceptés, un nouveau segment démarre sans raccord.
- `staleAfterMs` (2 min) : au-delà, le dernier point est dit ancien (`isLastPointStale`), sans jamais l'assimiler à un arrêt.

Distance et durée (`liveTrackStats`) : distance à la sphère (`haversineM`, déjà utilisé par le profil et les statistiques de trace), coupures non comptées. La durée du segment en cours avance avec l'horloge (`useNow`, relue chaque minute) pendant l'enregistrement, pour que l'affichage ne reste pas figé entre deux points ; elle se fige à la pause ou à l'arrêt, comme les segments précédents.

Export : `liveTrackSegments` donne des `TrackSegment[]` (un par coupure) réutilisés tels quels par `buildGpx` (`domain/outing/export-gpx.ts`, déjà utilisé par l'export de sortie et le tracé à la main) : aucune logique XML dupliquée. « Ouvrir comme trace » passe par le même texte GPX, relu par `parseGpx` exactement comme un fichier importé (même panneau, même profil, même préparation).

## Stockage (`src/lib/live-track-store.ts`)
IndexedDB à part (base `alpisafe-trace-locale`, distincte de celle des sorties enregistrées `outing-store.ts`) : une trace en cours peut grossir pendant des heures, sans toucher au stockage des sorties déjà préparées. Une seule ligne (`"en-cours"`), relue à l'ouverture de l'onglet comme les sorties enregistrées (`useSyncExternalStore`). Écriture après chaque point accepté ; un échec (stockage plein ou refusé) est annoncé (`status: "full"`) sans arrêter l'enregistrement en mémoire. Relecture défensive (`readLiveTrackState`, même esprit que `readSavedOuting`) : un point abîmé est écarté plutôt que de rendre une trace fausse.

## Géolocalisation (`src/components/map/useLiveTrack.ts`)
`navigator.geolocation.watchPosition`, démarré seulement par `start`/`resume`, jamais au chargement de la page. Le hook tourne en continu dans `MapExplorer` (pas seulement quand l'onglet Trace est ouvert) : changer d'onglet ne coupe pas l'enregistrement. Erreurs de géolocalisation (refus, position indisponible) affichées telles quelles, sans jamais les confondre avec un arrêt volontaire.

## Carte (`src/map/style.ts`, `MapCanvas`)
Nouvelles sources `live-track` (lignes, une par segment) et `live-position` (point) dans `StyleInput.live`, dessinées comme la trace affichée (trait plein, liseré clair) avec un repère de position (halo + point). Aucune tuile ni service distant supplémentaire : tout est local.

## Sécurité et textes
`next.config.ts` : `Permissions-Policy` passe de `geolocation=()` à `geolocation=(self)` (sinon l'API serait bloquée par la page elle-même). CSP inchangée : la géolocalisation est une API du navigateur, pas une requête réseau. `docs/confidentialite-brouillon.md` mis à jour (la trace GPS reste sur l'appareil, comme les sorties enregistrées). Textes dans `src/i18n/fr.ts`, clé `liveTrack`, ton « partenaire de cordée ».

## Hors lot
Partage en direct (téléphone, groupe), révocation, liens Garmin LiveTrack/MapShare, inReach, check-in, heure de retour, fiche d'urgence : tout dépend de comptes et d'un serveur, prévu au sprint 4 complet (voir `reste-a-faire.md`).
