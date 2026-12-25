# Correspondance des chemins (réorganisation du 25/12/2026)

Le code a été rangé par fonctionnalité. Les noms de fichiers n'ont pas changé, seuls les dossiers. Les conceptions datées de `docs/superpowers/` et le journal gardent parfois les anciens chemins : cette table permet de s'y retrouver.

Les tests unitaires de `tests/unit/` sont dans le dossier `tests/` de leur fonctionnalité, de `src/ui` ou de `src/shared`. Les lots #89 et #92, arrivés pendant la réorganisation, sont rangés de la même façon : `massif-at.ts` et `bra-massifs` dans `meteo-avalanches/avalanches/`, `points.ts` et `RefugePoints.tsx` dans `refuges/`, `waypoints.ts`, `c2c-text.ts` et `RoutePrep.tsx` dans `itineraires/`, `fr-points.ts` dans `src/shared/i18n/`.

Restent dans `tests/unit/` : les tests transverses et ceux des migrations.

## Reprendre une branche commencée avant

Git suit en général les fichiers déplacés lors d'une fusion. Restent à faire à la main : ranger les fichiers **nouveaux** de la branche au bon endroit, puis corriger leurs imports. `npm run typecheck` liste ceux qui manquent.

| Nouveau fichier créé dans… | À ranger dans… |
|---|---|
| `src/domain/<sujet>/` | `logique/` de la fonctionnalité |
| `src/lib/` | `donnees/` de la fonctionnalité, ou `src/shared/` s'il sert à plusieurs |
| `src/components/<sujet>/` | `composants/` de la fonctionnalité, ou `src/ui/` s'il est générique |
| `src/content/`, `src/design/*.json` | La fonctionnalité qui lit ces données |
| `tests/unit/` | `tests/` de la fonctionnalité |

## Documents de refonte

Réunis dans [`docs/refonte/`](refonte/README.md) : le journal `docs/refonte-relecture.md`, la maquette `docs/maquettes/2026-12-07-refonte-glacier.html` et neuf conceptions de `docs/superpowers/specs/`. Noms de fichiers inchangés.

## Table

### `src/app/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/ui/styles/` | `globals.css` |

### `src/app/[lang]/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/accueil/` | `accueil.css` |

### `src/app/[lang]/carte/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/carte/` | `carte.css` |

### `src/app/[lang]/climat/glaciers-suisses/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/climat-glaciers/` | `glaciers-suisses.css` |

### `src/app/[lang]/compte/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/comptes/composants/` | `CompteClient.tsx` |

### `src/app/[lang]/compte/nouveau-mot-de-passe/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/comptes/composants/` | `NouveauMotDePasseClient.tsx` |

### `src/app/[lang]/preparer/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/preparation-sorties/` | `preparer.css` |

### `src/app/[lang]/suivi/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/partage-gps/composants/` | `SuiviClient.tsx` |

### `src/components/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/ui/layout/` | `SiteHeader.tsx`, `SiteFooter.tsx`, `NavLinks.tsx`, `NightMarker.tsx`, `TextPage.tsx` |
| `src/ui/composants/` | `ContourArt.tsx`, `ThemeToggle.tsx` |
| `src/shared/seo/` | `JsonLd.tsx` |
| `src/shared/recherche-lieux/` | `PlaceSearch.tsx` |

### `src/components/alerts/`

Tout est dans `src/features/alertes/composants/`.

### `src/components/conditions/`

Tout est dans `src/features/debits-et-glace/composants/`.

### `src/components/home/`

Tout est dans `src/features/accueil/composants/`.

### `src/components/map/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/meteo-avalanches/meteo/composants/` | `AloftSection.tsx`, `AltitudeLevels.tsx`, `ModelComparison.tsx`, `SnowDepth.tsx`, `SnowMeasures.tsx`, `WeatherCells.tsx`, `WeatherDeeper.tsx`, `WeatherPanel.tsx`, `WeatherPassages.tsx`, `WeatherReadFirst.tsx`, `WeatherTimeBar.tsx`, `WeatherTimeline.tsx`, `useWeather.ts` |
| `src/features/carte/composants/` | `AspectsLegend.tsx`, `IgnLegends.tsx`, `LayersPanel.tsx`, `MapCanvas.tsx`, `MapExplorer.tsx`, `MapNotices.tsx`, `MassifUrl.tsx`, `MassifsPanel.tsx`, `PanelResizer.tsx`, `PanelUrl.tsx`, `PlacesPanel.tsx`, `SimpleMap.tsx`, `SlopesLegend.tsx` |
| `src/features/meteo-avalanches/avalanches/composants/` | `AvalancheBulletin.tsx`, `AvalancheSection.tsx`, `BraDetails.tsx`, `BulletinCrossing.tsx`, `FrenchAvalancheSection.tsx`, `useAvalanche.ts`, `useFrenchAvalanche.ts` |
| `src/features/itineraires/composants/` | `RouteComparator.tsx`, `RoutesFilters.tsx`, `RoutesSection.tsx`, `SkitourSection.tsx`, `TraceSearch.tsx`, `useRoutes.ts` |
| `src/features/partage-gps/composants/` | `LiveTrackPanel.tsx`, `SharePanel.tsx`, `useLiveShare.ts`, `useLiveTrack.ts` |
| `src/features/preparation-sorties/composants/trace/` | `DrawPanel.tsx`, `GpxPanel.tsx`, `ElevationProfile.tsx` |
| `src/features/refuges/composants/` | `RefugesSection.tsx`, `RefugeOpening.tsx`, `useRefuges.ts` |
| `src/features/preparation-sorties/composants/atelier/` | `SortieRail.tsx`, `SortieStart.tsx` |
| `src/features/parkings/composants/` | `ParkingsSection.tsx`, `useParkings.ts` |
| `src/features/domaines-skiables/composants/` | `SkiSection.tsx`, `useSki.ts` |
| `src/features/zones-protegees/composants/` | `ZonesSection.tsx`, `useZones.ts` |
| `src/features/webcams/composants/` | `WebcamsSection.tsx`, `useWebcams.ts` |
| `src/ui/composants/` | `OrientationRose.tsx` |
| `src/shared/recherche-lieux/` | `usePlaceSearch.ts` |
| `src/shared/gpx/` | `gpx-worker.ts` |
| `src/shared/hooks/` | `useNow.ts` |

### `src/components/meteo/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/meteo-avalanches/meteo/composants/` | `AddToOuting.tsx`, `ForecastView.tsx`, `MeteoShell.tsx`, `OutingLinks.tsx`, `PlacePicker.tsx`, `StoriesView.tsx` |
| `src/features/meteo-avalanches/avalanches/composants/` | `AvalancheView.tsx` |

### `src/components/offline/`

Tout est dans `src/features/hors-ligne/composants/`.

### `src/components/outing/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/preparation-sorties/composants/atelier/` | `BriefingSection.tsx`, `ChecklistSection.tsx`, `CheckpointsSection.tsx`, `DetailsSection.tsx`, `ElsewhereSection.tsx`, `ExportSection.tsx`, `GradeGauges.tsx`, `HutsSection.tsx`, `OutingHeader.tsx`, `OutingPanel.tsx`, `PackSection.tsx`, `PartySection.tsx`, `RatingFields.tsx`, `RatingSection.tsx`, `ReminderSection.tsx`, `SaveSection.tsx`, `SavedOutings.tsx`, `ScheduleSection.tsx`, `StagesSection.tsx`, `StepBar.tsx`, `TurnaroundSection.tsx`, `VariantSection.tsx`, `useOuting.ts`, `useSaveOuting.ts` |
| `src/features/preparation-sorties/composants/relecture/` | `SynthesisSection.tsx` |
| `src/features/climat-glaciers/` | `useGlaciers.ts` |
| `src/features/alertes/composants/` | `FollowButton.tsx` |
| `src/features/comptes/composants/` | `AccountOutings.tsx` |

### `src/components/prepare/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/preparation-sorties/composants/parcours/` | `ConditionsStep.tsx`, `Gate.tsx`, `HeadMeta.tsx`, `LieuDate.tsx`, `LieuMap.tsx`, `LieuStep.tsx`, `MeteoStep.tsx`, `MiniMap.tsx`, `OrganisationStep.tsx`, `PrepBar.tsx`, `PrepContext.tsx`, `Reasons.tsx`, `RepliStep.tsx`, `RouteRatings.tsx`, `RouteSourceBlock.tsx`, `SavedLine.tsx`, `StatusBanner.tsx`, `StepBody.tsx`, `StepHead.tsx`, `TrackStatus.tsx`, `Trail.tsx`, `saver.ts`, `usePrepMap.ts`, `usePreparation.ts`, `useTrack.ts`, `RouteCredit.tsx` |
| `src/features/preparation-sorties/composants/relecture/` | `RelireStep.tsx`, `ReviewSheet.tsx`, `ReviewBulletins.tsx`, `ForecastCopy.tsx` |
| `src/features/meteo-avalanches/meteo/composants/` | `DayProfile.tsx`, `DaySlotsList.tsx` |
| `src/shared/hooks/` | `useMedia.ts` |

### `src/components/ui/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/ui/composants/` | `Fold.tsx`, `Icon.tsx`, `IntentLink.tsx`, `More.tsx`, `RiskIcon.tsx`, `Segmented.tsx` |
| `src/features/meteo-avalanches/avalanches/composants/` | `AltitudeBand.tsx`, `DangerIcon.tsx` |

### `src/content/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/massifs/` | `massifs.ts` |

### `src/design/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/accueil/logique/` | `relief-ecrins.json`, `trace-ecrins.json` |
| `src/ui/styles/` | `tokens.ts`, `contrast.ts` |
| `src/features/meteo-avalanches/avalanches/donnees/` | `eaws-regions.json` |
| `src/ui/composants/` | `hero-contours.json` |

### `src/domain/`

Tout est dans `src/ui/layout/`.

### `src/domain/accounts/`

Tout est dans `src/features/comptes/logique/`.

### `src/domain/alerts/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/alertes/logique/` | `changes.ts` |

### `src/domain/avalanche/`

Tout est dans `src/features/meteo-avalanches/avalanches/logique/`.

### `src/domain/climat/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/climat-glaciers/` | `glacier-changes.ts` |

### `src/domain/conditions/`

Tout est dans `src/features/debits-et-glace/logique/`.

### `src/domain/gpx/`

Tout est dans `src/shared/gpx/`.

### `src/domain/home/`

Tout est dans `src/features/accueil/logique/`.

### `src/domain/map/`

Tout est dans `src/features/carte/logique/`.

### `src/domain/massifs/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/massifs/` | `page.ts` |

### `src/domain/offline/`

Tout est dans `src/features/hors-ligne/logique/`.

### `src/domain/outing/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/preparation-sorties/logique/sortie/` | `briefing.ts`, `cautions.ts`, `checklist.ts`, `checkpoints.ts`, `compare.ts`, `details.ts`, `draw.ts`, `elsewhere.ts`, `export-gpx.ts`, `huts.ts`, `markup.ts`, `merge.ts`, `pack.ts`, `party-check.ts`, `passage-input.ts`, `rating.ts`, `reminder.ts`, `saved.ts`, `scales.ts`, `schedule.ts`, `sheet-from-saved.ts`, `sheet.ts`, `stages.ts`, `status.ts`, `steps.ts`, `swap.ts`, `synthesis.ts`, `turnaround.ts` |
| `src/features/itineraires/logique/` | `route-compare.ts` |

### `src/domain/parkings/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/parkings/logique/` | `parkings.ts` |

### `src/domain/prepare/`

Tout est dans `src/features/preparation-sorties/logique/parcours/`.

### `src/domain/refuges/`

Tout est dans `src/features/refuges/logique/`.

### `src/domain/routes/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/itineraires/logique/` | `activity-icon.ts`, `c2c.ts`, `disclosure.ts`, `filters.ts`, `grade-scales.ts`, `osm.ts`, `routes.ts`, `skitour.ts`, `warning.ts` |
| `src/shared/validation/` | `read.ts`, `links.ts` |
| `src/shared/geo/` | `geo.ts`, `orientations.ts` |

### `src/domain/search/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/recherche-lieux/` | `places.ts` |

### `src/domain/sharing/`

Tout est dans `src/features/partage-gps/logique/`.

### `src/domain/ski/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/domaines-skiables/logique/` | `areas.ts` |

### `src/domain/terrain/`

Tout est dans `src/features/carte/relief/`.

### `src/domain/track/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/trace/` | `chart.ts`, `format.ts`, `gradient.ts`, `profile.ts`, `slope.ts`, `stats.ts` |
| `src/features/partage-gps/logique/` | `live.ts` |

### `src/domain/weather/`

Tout est dans `src/features/meteo-avalanches/meteo/logique/`.

### `src/domain/webcams/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/webcams/logique/` | `webcams.ts` |

### `src/domain/xml/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/validation/` | `light.ts` |

### `src/domain/zones/`

Tout est dans `src/features/zones-protegees/logique/`.

### `src/i18n/`

Tout est dans `src/shared/i18n/`.

### `src/lib/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/meteo-avalanches/avalanches/donnees/` | `avalanche.ts`, `avalanche-server.ts`, `bra.ts`, `bra-server.ts`, `bra-crossing.ts`, `bra-centres.ts` (ancien `src/content/`), `bra-massifs.ts`, `bra-massifs.json` (ancien `src/design/`), `bulletin-crossing.ts` |
| `src/features/meteo-avalanches/meteo/donnees/` | `weather.ts`, `snow.ts`, `snow-server.ts`, `nivo-server.ts`, `rainviewer.ts` |
| `src/features/itineraires/donnees/` | `routes.ts`, `routes-server.ts`, `skitour.ts`, `skitour-server.ts`, `route-weather.ts` |
| `src/features/debits-et-glace/donnees/` | `hydro.ts`, `hydro-server.ts`, `ice.ts` |
| `src/shared/supabase/` | `supabase-browser.ts`, `supabase-browser-lazy.ts`, `supabase-server.ts` |
| `src/shared/stockage/` | `browser-store.ts`, `files.ts`, `preferences.ts` |
| `src/features/preparation-sorties/donnees/` | `outing-store.ts`, `track-aspects.ts` |
| `src/features/webcams/donnees/` | `webcams.ts`, `webcams-server.ts` |
| `src/features/alertes/donnees/` | `follow-observe.ts`, `follow-store.ts` |
| `src/features/partage-gps/donnees/` | `live-share.ts`, `live-track-store.ts` |
| `src/features/carte/relief/` | `terrain-sampler.ts` |
| `src/features/refuges/donnees/` | `refuges.ts` |
| `src/features/parkings/donnees/` | `parkings.ts` |
| `src/features/domaines-skiables/donnees/` | `ski.ts` |
| `src/features/zones-protegees/donnees/` | `zones.ts` |
| `src/features/comptes/donnees/` | `account-outings.ts` |
| `src/ui/styles/` | `theme-script.ts` |
| `src/shared/recherche-lieux/` | `place-search.ts` |
| `src/shared/osm/` | `osm-server.ts` |

### `src/map/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/carte/style/` | `arrow.ts`, `gpx-data.ts`, `layers.ts`, `style.ts` |
| `src/features/carte/relief/` | `terrain-protocols.ts` |

### `src/providers/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/providers/` | `index.ts` |

### `src/security/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/securite/` | `csp.ts` |

### `src/seo/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/shared/seo/` | `site.ts` |

### `src/workers/`

| Nouveau dossier | Fichiers |
|---|---|
| `src/features/carte/relief/` | `terrain.worker.ts` |
| `src/shared/gpx/` | `gpx.worker.ts` |
