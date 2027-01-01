import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { More } from "@/ui/composants/More";
import { OFFICIAL_SOURCES } from "@/features/refuges/logique/catalogue/officiel";
import { SCALES } from "@/features/preparation-sorties/logique/sortie/scales";
import { routesDisclosure } from "@/features/itineraires/logique/disclosure";
import { SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import { skitourOn } from "@/features/itineraires/logique/skitour";
import { frSkitour } from "@/shared/i18n/fr-skitour";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { frCommentCEstFait } from "@/shared/i18n/fr-comment-c-est-fait";
import { braConfigured } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { navarreEnabled } from "@/features/routes-et-cols/donnees/navarre-server";
import { SourceHealth } from "@/features/sante-des-sources/composants/SourceHealth";
import { sourceHealthTexts } from "@/shared/i18n/fr-sante-sources";
import { ainevaAvailable, aranAvailable, bulletinAvailable, euregioAvailable, providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

/** `null` quand toutes les sources d’itinéraires sont coupées : la page ne parle pas d’une fonction absente. */
const routes = routesDisclosure({ c2c: providers.routes.c2c.enabled, osm: providers.routes.osm.enabled, ch: providers.routes.ch.enabled, official: { paca: providers.routes.paca?.enabled, hg: providers.routes.hg?.enabled, nav: providers.routes.nav?.enabled } });

export const metadata: Metadata = pageMetadata({
  path: "/fr/sources",
  title: "Sources et données de la carte",
  description: `D’où viennent les fonds, les pentes, le relief 3D, la météo${routes ? `, le bulletin d’avalanche et ${routes.description}` : " et le bulletin d’avalanche"} d’AlpiSafe, sous quelles licences, et ce qui n’est pas encore branché.`,
});

const SOURCES = [
  { name: "Plan IGN", use: "Fond « IGN topo », France", provider: "IGN, Géoplateforme (WMTS public)", licence: "Données ouvertes, conditions de la Géoplateforme", href: "https://cartes.gouv.fr/cgu" },
  { name: "Carte des pentes", use: "Pentes de 30° et plus en quatre classes, par-dessus la carte, France seulement ; date de mise à jour non publiée", provider: "IGN, Géoplateforme (WMTS public), d’après le modèle LiDAR HD selon sa description", licence: "Licence Ouverte (Etalab), par défaut selon la Géoplateforme : pas de fiche propre à la couche", href: "https://cartes.gouv.fr/cgu" },
  ...(providers.ignPhoto.enabled ? [{ name: "Photographies aériennes", use: "Fond « Photo », France seulement ; la neige et les glaciers visibles datent de la prise de vue", provider: "IGN (BD ORTHO), Géoplateforme (WMTS public)", licence: "Licence Ouverte 2.0 (Etalab)", href: "https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO" }] : []),
  ...(providers.ignTraces.enabled ? [{ name: "Traces de randonnée hivernale", use: "Itinéraires connus à ski ou à raquettes et passages délicats, par-dessus la carte, France seulement ; pas des traces du jour, date de chaque trace non publiée", provider: "Fondation Petzl avec Skitourenguru, diffusées par l’IGN, Géoplateforme (WMTS public)", licence: "Licence Ouverte 2.0 (Etalab)", href: "https://cartes.gouv.fr/rechercher-une-donnee/dataset/PETZL_TRACES-RANDO-HIVERNALE" }] : []),
  ...(providers.ignRelief.enabled ? [{ name: "Relief LiDAR HD", use: "Ombrage fin du sol par-dessus la carte, France seulement", provider: "IGN (MNT LiDAR HD), Géoplateforme (WMTS public)", licence: "Licence Ouverte 2.0 (Etalab)", href: "https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_MNT-LIDAR-HD" }] : []),
  ...(providers.swissMap.enabled ? [{ name: "Cartes nationales swisstopo", use: "Fond « swisstopo », proposé quand la carte est en Suisse", provider: "Office fédéral de topographie swisstopo (WMTS public)", licence: "Données ouvertes de swisstopo : usage libre, source obligatoire", href: "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices" }] : []),
  ...(providers.swissPhoto.enabled ? [{ name: "SWISSIMAGE", use: "Fond « Photo » en Suisse ; la neige et les glaciers visibles datent de la prise de vue", provider: "Office fédéral de topographie swisstopo (WMTS public)", licence: "Données ouvertes de swisstopo : usage libre, source obligatoire", href: "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices" }] : []),
  ...(providers.swissSki.enabled ? [{ name: "Itinéraires à ski et à raquettes suisses", use: "Par-dessus la carte, Suisse et abords ; mise à jour annuelle ; pas des traces du jour", provider: "swisstopo avec le Club Alpin Suisse CAS (WMTS public)", licence: "Opendata BY : utilisation libre, source obligatoire", href: "https://www.geocat.ch/geonetwork/srv/fre/catalog.search#/metadata/33090bf2-e8e5-4776-9f64-00d7a6170808" }] : []),
  { name: "OpenStreetMap via OpenFreeMap", use: "Fond « Topo Alpes » : chemins, sommets, glaciers, refuges, points d’eau, transports", provider: "Contributeurs OpenStreetMap, schéma OpenMapTiles", licence: "ODbL pour les données OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
  { name: "Géocodage de la Géoplateforme", use: "Recherche de lieux, départements français des Alpes et des Pyrénées, Corse", provider: "IGN (points d’intérêt de la BD TOPO®)", licence: "Licence Ouverte 2.0, 50 requêtes par seconde et par adresse", href: "https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/geocodage/" },
  { name: "Photon", use: "Recherche de lieux dans les Alpes, les Pyrénées et en Corse, Andorre comprise", provider: "komoot, données des contributeurs OpenStreetMap", licence: "Données ODbL ; service gratuit à usage raisonnable, sans garantie", href: "https://photon.komoot.io" },
  { name: "Open-Meteo", use: "Prévision heure par heure d’un point, à la demande : température, vent, rafales, précipitations, neige, nuages, isotherme 0 °C ; comparaison de quatre modèles, ou de cinq modèles à maille fine, sur ce point, au clic ; écart entre les scénarios d’ICON-EU, au clic ; nuages par couche, ensoleillement, probabilité de précipitations, limite pluie-neige, indice d’orage et vent en altitude libre, au clic", provider: "Open-Meteo (Suisse), d’après les modèles du Deutscher Wetterdienst (ICON), de Météo-France (AROME, ARPEGE), de MétéoSuisse (ICON-CH), d’ItaliaMeteo-ARPAE (ICON-2I) et de l’ECMWF (IFS)", licence: "Open-Meteo : CC BY 4.0 ; offre gratuite réservée à un usage non commercial. Producteurs : CC BY pour le DWD, MétéoSuisse, ItaliaMeteo-ARPAE et l’ECMWF, Licence Ouverte 2.0 (Etalab) pour Météo-France", href: "https://open-meteo.com/en/licence" },
  ...(providers.dwdWms.enabled ? [{ name: "Cartes animées (DWD)", use: "Pluie, neige, vent et température prévus, heure par heure sur 24 heures, par-dessus la carte, seulement quand la couche est choisie", provider: "Deutscher Wetterdienst, service de cartes (WMS), modèles ICON-EU et ICON mondial", licence: "CC BY 4.0", href: "https://www.dwd.de/DE/service/rechtliche_hinweise/rechtliche_hinweise_node.html" }] : []),
  ...(providers.eumetview.enabled ? [{ name: "Nuages (EUMETSAT, Meteosat)", use: "Images satellite des 6 dernières heures, une toutes les 30 minutes, par-dessus la carte, seulement quand la couche est choisie ; une observation passée, pas une prévision", provider: "EUMETSAT, service EUMETView (WMS), satellite Meteosat Troisième Génération", licence: "CC BY 4.0 (Data Policy d’EUMETSAT, art. 5.1) : contient des données Meteosat modifiées d’EUMETSAT", href: "https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf" }] : []),
  ...(providers.gibs.enabled ? [{ name: "Neige vue du satellite (NASA GIBS)", use: "Indice de neige vu par satellite, une image par jour sur les 5 derniers jours et le jour même, par-dessus la carte, seulement quand la couche est choisie ; ni hauteur ni tenue de la neige. Sans couleur : aucune neige vue, ou rien de lisible (nuages, nuit, eau, donnée manquante) ; la part cachée par les nuages n’est pas connue. La couleur peut se tromper : une ombre ou le bord d’un nuage peut passer pour de la neige. Sous la forêt, la neige peut ne pas se voir. Un pixel couvre environ 375 m : ni un couloir ni un névé. La neige mince est moins bien détectée. L’image du jour peut manquer", provider: "NASA, Global Imagery Browse Services (GIBS), capteur VIIRS du satellite NOAA-20", licence: "Gratuit, sans clé ; partage libre et ouvert selon la documentation de GIBS, avec la mention : We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).", href: "https://nasa-gibs.github.io/gibs-api-docs/" }] : []),
  ...(providers.rainviewer.enabled ? [{ name: "Radar (RainViewer)", use: "Précipitations observées sur les 2 dernières heures, par-dessus la carte, seulement quand la couche est choisie ; zoom limité", provider: "RainViewer", licence: "Gratuit, sans clé ; usage personnel et éducatif seulement selon sa page API, sans garantie : à revoir avant toute ouverture publique", href: "https://www.rainviewer.com/api.html" }] : []),
  ...(bulletinAvailable ? [{ name: "SLF", use: "Bulletin d’avalanche officiel, Suisse et Liechtenstein : zone, validité, degré, problèmes, altitudes, orientations, texte", provider: "WSL Institut pour l’étude de la neige et des avalanches SLF (www.slf.ch)", licence: "CC BY 4.0", href: "https://www.slf.ch" }] : []),
  ...(providers.snowStations.enabled ? [{ name: "SLF, mesures de neige", use: "Hauteur de neige, température de l’air, vent et rafales mesurés par les stations automatiques, et neige des 24 h mesurée à la main (Suisse et Liechtenstein), à la demande. Relais du serveur d’AlpiSafe : seuls des codes de station partent, aucune coordonnée. Affichées à part de la neige du modèle", provider: "WSL Institut pour l’étude de la neige et des avalanches SLF (www.slf.ch), réseau IMIS et sites de mesure ; données brutes, pas toujours corrigées ni contrôlées", licence: "CC BY 4.0", href: "https://www.slf.ch/en/services-and-products/slf-data-service/" }] : []),
  ...(providers.meteoSwiss.enabled ? [{ name: "MétéoSuisse, stations automatiques", use: "Température, vent, rafales, humidité, précipitations, ensoleillement et hauteur de neige mesurés (Suisse et abords), à la demande. Ton navigateur lit le fichier des deux stations les plus proches : le serveur voit leurs codes et ton adresse IP, jamais ton point", provider: "Source: MeteoSwiss (Office fédéral de météorologie et de climatologie), data.geo.admin.ch ; valeurs arrondies par AlpiSafe", licence: "CC BY 4.0", href: "https://opendatadocs.meteoswiss.ch/general/terms-of-use" }] : []),
  ...(providers.tyrolStations.enabled ? [{ name: "Stations de mesure du Tyrol", use: "Hauteur de neige et sa variation, air, vent et rafales des stations du Lawinenwarndienst Tirol, à la demande. Relais du serveur d’AlpiSafe : aucune coordonnée ne part", provider: "Land Tirol, Lawinenwarndienst (« Wetterstationsdaten Tirol ») ; valeurs arrondies par AlpiSafe", licence: "CC BY 4.0", href: "https://www.data.gv.at/katalog/datasets/bb43170b-30fb-48aa-893f-51c60d27056f" }] : []),
  ...(providers.geosphere.enabled ? [{ name: "GeoSphere Austria, stations TAWES", use: "Hauteur de neige, air, vent et rafales mesurés en Autriche, à la demande. Relais du serveur d’AlpiSafe : aucune coordonnée ne part", provider: "GeoSphere Austria, jeu tawes-v1-10min (DOI 10.60669/5ebv-gm29) ; vent converti en km/h, valeurs arrondies par AlpiSafe", licence: "CC BY 4.0", href: "https://data.hub.geosphere.at/dataset/tawes-v1-10min" }] : []),
  ...(providers.bolzano.enabled ? [{ name: "Stations du Haut-Adige", use: "Hauteur de neige, air, vent et rafales mesurés dans la province de Bolzano, à la demande. Relais du serveur d’AlpiSafe : aucune coordonnée ne part", provider: "Provincia autonoma di Bolzano, Open Data ; vent converti en km/h, valeurs arrondies par AlpiSafe", licence: "CC0", href: "https://data.civis.bz.it/it/dataset/misure-meteo-e-idrografiche" }] : []),
  ...(providers.piemonte.enabled ? [{ name: "Relevés de neige du Piémont", use: "Hauteur de neige validée, une fois par jour à 8 h, à la demande. Relais du serveur d’AlpiSafe : aucune coordonnée ne part", provider: "Fonte: Arpa Piemonte - www.arpa.piemonte.it ; valeurs arrondies par AlpiSafe", licence: "CC BY 4.0", href: "https://www.arpa.piemonte.it/note-legali" }] : []),
  ...(providers.trentino.enabled ? [{ name: "Stations du Trentin", use: "Hauteur de neige, air, vent et rafales des stations proches, à la demande. Relais du serveur d’AlpiSafe : seuls des codes de station partent, aucune coordonnée", provider: "Meteotrentino, Provincia autonoma di Trento ; vent converti en km/h, valeurs arrondies par AlpiSafe", licence: "CC BY 4.0", href: "https://dati.trentino.it/dataset/meteo-data" }] : []),
  ...(providers.nivoFr.enabled ? [{ name: "Météo-France, postes nivo-météo", use: "Hauteur de neige, neige fraîche, température, vent et chasse-neige relevés par les observateurs, avec environ un jour de retard, à la demande. Relais du serveur d’AlpiSafe : aucune coordonnée ne part. Le degré de danger estimé par l’observateur n’est pas repris", provider: "Météo-France, réseau nivo-météorologique ; valeurs converties et arrondies par AlpiSafe", licence: "Licence Ouverte 2.0", href: "https://www.data.gouv.fr/datasets/archive-reseau-nivo-meteorologique" }] : []),
  ...(euregioAvailable ? [{ name: "avalanche.report", use: "Bulletins d’avalanche officiels du Tyrol, du Haut-Adige, du Trentin et de Carinthie : zone, validité, degré, problèmes, altitudes, orientations, texte", provider: "Services d’alerte avalanches des provinces du Tyrol, de Bolzano, de Trente et de Carinthie", licence: "CC BY 4.0", href: "https://avalanche.report" }] : []),
  ...(providers.incidents.enabled ? [{ name: "avalanche.report, avalanches signalées", use: "Avalanches signalées aux services du Tyrol, du Haut-Adige, du Trentin et de Carinthie depuis le 1er octobre : date, lieu, altitude, orientation, type, taille, déclenchement, statut de la fiche. Relais du serveur d’AlpiSafe : seule la région part. Rien sur les personnes, ni le degré estimé par l’observateur. Liste incomplète", provider: "Lawinenwarndienst Tirol, Lawinenwarndienst Südtirol, Meteotrentino, LWD Kärnten, via avalanche.report ; champs choisis et traduits par AlpiSafe", licence: "CC BY 4.0", href: "https://avalanche.report/more/open-data" }] : []),
  ...(ainevaAvailable ? [{ name: "AINEVA", use: "Bulletins d’avalanche officiels du Piémont, de la Vallée d’Aoste, de Lombardie, de Vénétie, du Frioul-Vénétie Julienne et des Marches : zone, publication, validité, degré, problèmes, altitudes, orientations, texte", provider: "ARPA Piemonte, Regione Autonoma Valle d’Aosta, ARPA Lombardia, ARPA Veneto, Protezione Civile FVG, Protezione Civile Marche, via AINEVA", licence: "CC BY 4.0", href: "https://bollettini.aineva.it" }] : []),
  ...(aranAvailable ? [{ name: "Lauegi", use: "Bulletin d’avalanche officiel du Val d’Aran : zone, publication, validité, degré, problèmes, altitudes, orientations, texte", provider: "Lauegi, Conselh Generau d’Aran", licence: "CC BY 4.0", href: "https://lauegi.report" }] : []),
  ...(braConfigured ? [{ name: "Météo-France", use: "Bulletin d’estimation du risque d’avalanche par massif, en France : validité, degrés par altitude, évolution, pentes les plus dangereuses, texte, tendance", provider: "Météo-France, portail des API (API DonneesPubliquesBRA), relayé par le serveur d’AlpiSafe", licence: "Licence Ouverte 2.0 (Etalab)", href: "https://www.data.gouv.fr/datasets/bulletin-destimation-du-risque-davalanche" }] : []),
  { name: "Natural Earth", use: "Limites des pays, départements, régions et Länder, qui choisissent les sites proposés autour d’un lieu ; lues sur l’appareil. Une zone compte jusqu’à 2 km au-delà de sa limite. Le contour de la Suisse et du Liechtenstein, à 1,5 km près, décide si les fermetures des chemins suisses sont proposées. Ce ne sont pas des frontières officielles", provider: "Natural Earth 1:10m, version 5.1.2, fichier réduit et copié dans AlpiSafe le 28/12/2026", licence: "Domaine public", href: "https://github.com/nvkelso/natural-earth-vector/blob/master/LICENSE.md" },
  ...(braConfigured ? [{ name: "Contours des massifs du bulletin (Météo-France)", use: "Massif proposé d’après le lieu choisi, cherché sur l’appareil ; liste des massifs publiée le 26/11/2026, coordonnées arrondies à 4 décimales", provider: "Météo-France, data.gouv.fr (Archive des Bulletins Avalanches), fichier copié dans AlpiSafe", licence: "Licence Ouverte 2.0 (Etalab)", href: "https://www.data.gouv.fr/datasets/archive-des-bulletins-avalanches" }] : []),
  ...(providers.catalogue.enabled ? [{ name: "Refuges & Abris (OpenStreetMap)", use: "Catalogue des refuges, cabanes, abris et bivouacs des Alpes et des Pyrénées : nom, type, altitude, services écrits, date de chaque fiche. Lu à l’avance, servi par AlpiSafe : rien n’est demandé à OpenStreetMap pendant la visite", provider: "Contributeurs d’OpenStreetMap, lus par Overpass", licence: "ODbL 1.0", href: "https://www.openstreetmap.org/copyright" }] : []),
  ...(providers.catalogue.enabled ? Object.values(OFFICIAL_SOURCES).map((source) => ({ name: source.name, use: "Fiche d’un lieu de Refuges & Abris : ce que cet organisme en dit (nom, nature, altitude, date). Lu à l’avance, gardé à part du catalogue et servi par AlpiSafe", provider: source.producer, licence: source.licence, href: source.licenceUrl })) : []),
  ...(providers.refuges.enabled ? [{ name: "Refuges.info", use: "Refuges, gîtes d’étape, cabanes et abris, à la demande : altitude, places, état, contacts, accès, remarques, date de modification, commentaires avec leur auteur et leur date (photos non reprises) ; dans la synthèse d’une sortie, à la demande, les commentaires récents près de la trace ; points d’eau et passages délicats renseignés (un point d’eau peut être sec ou gelé, la liste des passages n’est pas complète)", provider: "© Les contributeurs de Refuges.info", licence: "CC BY-SA 2.0 ; service bénévole, sans garantie", href: "https://www.refuges.info/wiki/licence" }] : []),
  ...(providers.routes.c2c.enabled ? [{ name: "camptocamp", use: "Itinéraires de montagne, à la demande : nom, cotations et leur échelle, dates, tracé chargeable, description, remarques, matériel, pente et durée de la fiche ; refuges, abris, bivouacs, points d’eau et accès (capacité, gardiennage, équipement d’hiver, route en hiver, selon la fiche) ; sorties récentes et récits d’incident en liens seulement", provider: "© Contributeurs de camptocamp.org, relayé par le serveur d’AlpiSafe", licence: "CC BY-SA pour les itinéraires et les points de passage ; sorties et récits en CC BY-NC-ND, liens seulement, jamais recopiés", href: "https://www.camptocamp.org/articles/106728" }] : []),
  { name: "Skitour", ...(skitourOn ? frSkitour.source : frRoutesRecherche.skitourSource), href: SKITOUR_OUTINGS_URL },
  ...(providers.departures.enabled ? [{ name: "Horaires suisses", use: "Au clic, sous un arrêt situé en Suisse ou à moins de 2 km de son contour : les passages d’une journée (heure, ligne, destination, suppression, retard annoncé le jour même). Horaire prévu, pas une garantie de passage", provider: "opentransportdata.swiss, via transport.opendata.ch (Opendata.ch)", licence: "Conditions d’opentransportdata.swiss : données traitées et publiées librement, source citée, aucune garantie", href: "https://opentransportdata.swiss/en/terms-of-use/" }] : []),
  ...(providers.routes.osm.enabled ? [{ name: "OpenStreetMap via Overpass", use: "À la demande : sentiers et circuits VTT balisés (nom, numéro, réseau, tracé, distance annoncée, date de la liste) ; via ferrata et traces de ski de randonnée dessinées par des contributeurs (nom, tracé, cotation quand elle est écrite, date du chemin) ; domaines skiables et pistes de ski alpin (nom, emprise, tracé, sans difficulté, ouverture ni enneigement) ; refuges, à l’ouverture d’une fiche (ouverture et réservation déclarées, site, date) ; parkings à moins de 1,5 km du départ de ta trace ou du centre de la carte, hors accès privé (nom, accès, payant, places, altitude, hauteur maximale déclarée, date), sans places libres, fermetures de routes ni temps d’accès ; arrêts de transport à moins de 1,5 km du même point (arrêts de bus et de tram, gares, haltes, gares routières, gares de remontées, embarcadères : nom, type, lignes rattachées, réseau, exploitant, site déclaré, date), sans horaires ni temps d’accès", provider: "Contributeurs OpenStreetMap, interrogés par le serveur d’AlpiSafe sur des instances publiques d’Overpass, dans cet ordre : ovp.dresel.systems (Allemagne), overpass.private.coffee (Autriche), overpass-api.de (FOSSGIS, Allemagne)", licence: "ODbL ; instances publiques gratuites, sans garantie", href: "https://www.openstreetmap.org/copyright" }] : []),
  ...(providers.bisonFute.enabled ? [{ name: "Bison Futé, événements routiers", use: "Fermetures, travaux et mesures publiés près du départ de ta trace, à la demande : routes nationales non concédées et quelques routes départementales. Ni les autoroutes concédées ni la plupart des routes départementales. Relais du serveur d’AlpiSafe : aucune coordonnée ne part", provider: "État, directions interdépartementales des routes ; fichier relu au plus toutes les 15 minutes", licence: "Licence Ouverte 2.0, source et date de mise à jour à citer", href: "https://www.bison-fute.gouv.fr/donnees-sur-la-circulation-du,langen.html" }] : []),
  ...(providers.ignRoads.enabled ? [{ name: "BD TOPO, fermetures saisonnières des routes", use: "Périodes de fermeture habituelle notées sur les routes à moins de 30 km du départ, à la demande. Pas l’état du jour ; une route sans mention peut fermer l’hiver. Ton navigateur envoie à l’IGN un rectangle autour du départ, arrondi à environ 1 km", provider: "IGN, BD TOPO®, mise à jour trimestrielle", licence: "Licence Ouverte 2.0, source et date à citer", href: "https://www.data.gouv.fr/datasets/bd-topo-r" }] : []),
  ...(providers.ignRoads.enabled ? [{ name: "BD TOPO, glaciers traversés par ta trace", use: "Au clic, dans « Préparer » : contours classés « Glacier, névé » que la trace coupe en France. L’année du relevé d’un contour n’est pas publiée ; seule la date de modification de sa fiche est dite. Ton navigateur envoie à l’IGN un rectangle autour de la trace, arrondi à environ 1 km, jamais la trace", provider: "IGN, BD TOPO®", licence: "Licence Ouverte 2.0, source et date à citer", href: "https://www.data.gouv.fr/datasets/bd-topo-r" }] : []),
  ...(providers.bolzanoRoads.enabled ? [{ name: "Annonces routières du Haut-Adige", use: "Fermetures, cols et travaux publiés dans la province de Bolzano, à la demande, dans la langue de l’émetteur. Ton navigateur lit toutes les annonces en cours : aucune coordonnée ne part", provider: "Province autonome de Bolzano, par Open Data Hub (NOI Techpark)", licence: "CC0, écrite sur chaque annonce", href: "https://opendatahub.com/" }] : []),
  ...(navarreEnabled ? [{ name: "État des routes de Navarre", use: "Routes coupées, travaux et neige publiés près du départ de ta trace, à la demande, en espagnol. Positions converties, quelques valeurs traduites et tri par AlpiSafe. Relais du serveur d’AlpiSafe : aucune coordonnée ne part. Conditions lues le 28/12/2026", provider: "Fuente de los datos: Gobierno de Navarra ; fichier relu au plus toutes les 15 minutes", licence: "CC BY 4.0", href: "https://datosabiertos.navarra.es/dataset/informaci-n-sobre-el-estado-de-las-carreteras-de-navarra" }] : []),
  { name: "OpenStreetMap, restrictions saisonnières des cols", use: "Ce que des contributeurs déclarent sur les cols et les routes des Alpes hors de France, des Pyrénées espagnoles et d’Andorre : ni l’état du jour ni une liste complète. Fichier préparé à l’avance et servi par AlpiSafe, lu à la demande : la recherche se fait sur ton appareil, aucune coordonnée ne part", provider: "Contributeurs d’OpenStreetMap, lus par Overpass", licence: "ODbL 1.0", href: "https://www.openstreetmap.org/copyright" },
  ...(providers.hubeau.enabled ? [{ name: "Hub’Eau, cours d’eau (France)", use: "Hauteur d’eau et débit mesurés par les stations hydrométriques proches d’un départ, à la demande : station, distance, valeur, date et heure de la mesure. Relais du serveur d’AlpiSafe : seul un point arrondi à environ 1 km est transmis. Aucune valeur n’est qualifiée. Conditions lues le 22/12/2026", provider: "Hub’Eau (Office français de la biodiversité, SCHAPI/Vigicrues, BRGM) ; mesures brutes, service sans garantie", licence: "Licence Ouverte Etalab 2.0, auteur à citer", href: "https://hubeau.eaufrance.fr/page/api-hydrometrie" }] : []),
  ...(providers.meteoalarm.enabled ? [{ name: "MeteoAlarm, vigilances (France)", use: "Vigilances jaunes, orange et rouges des départements d’un point ou d’une trace, à la demande : phénomène, niveau, heures, textes du service. Relais du serveur d’AlpiSafe : seuls des numéros de département partent, MeteoAlarm ne reçoit rien de toi. Contours des départements : IGN, ADMIN EXPRESS, simplifiés par AlpiSafe. Conditions lues le 28/12/2026", provider: "METEO-FRANCE, redistribuée par MeteoAlarm (EUMETNET) ; flux relu au plus toutes les deux minutes", licence: "Équivalente à CC BY 4.0, avec heure d’émission, lien et mention du décalage possible ; contours en Licence Ouverte 2.0", href: "https://meteoalarm.org/en/live/page/terms-and-conditions" }] : []),
  ...(providers.vigicrues.enabled ? [{ name: "Vigicrues, vigilance crues (France)", use: "Niveau de vigilance des tronçons surveillés proches d’un départ, à la demande, avec la date du bulletin. Relais du serveur d’AlpiSafe : Vigicrues ne reçoit aucune coordonnée. Conditions lues le 28/12/2026", provider: "Vigicrues (© VIGICRUES) ; niveaux définis par le Sandre", licence: "Licence Ouverte Etalab 2.0, source et date à citer", href: "https://www.vigicrues.gouv.fr/categorie/2" }] : []),
  ...(providers.hydroCh.enabled ? [{ name: "OFEV sur LINDAS, débits (Suisse)", use: "Débit des stations de rivière proches d’un départ, à la demande, au plus une requête nationale toutes les 10 minutes, sans coordonnées. Valeurs converties en l/s. Jeu marqué provisoire par l’OFEV. Conditions lues le 28/12/2026", provider: "Office fédéral de l’environnement (OFEV / BAFU), « Current hydrological monitoring data from the FOEN » ; mesures brutes", licence: "Utilisation libre (Open use)", href: "https://environment.ld.admin.ch/.well-known/void/dataset/hydro" }] : []),
  ...(providers.hydroAt.enabled ? [{ name: "Pegel Aktuell, cours d’eau (Autriche)", use: "Débit ou niveau des stations proches d’un départ, à la demande. La source reçoit, par le serveur d’AlpiSafe, un rectangle autour d’un point arrondi à environ 1 km. Valeurs converties. Conditions lues le 28/12/2026", provider: "BMLUK et services hydrographiques des Länder, Datenquelle: ehyd.gv.at ; valeurs brutes", licence: "CC BY 4.0", href: "https://ehyd.gv.at" }] : []),
  ...(providers.bolzano.enabled ? [{ name: "Province de Bolzano, cours d’eau", use: "Débit et niveau à l’échelle des stations de rivière proches d’un départ, à la demande, sans coordonnées envoyées. Valeurs converties. Fiche lue le 27/12/2026", provider: "Province autonome de Bolzano, données ouvertes ; mesures brutes", licence: "CC0 1.0", href: "https://data.civis.bz.it/it/dataset/misure-meteo-e-idrografiche" }] : []),
  ...(providers.routes.paca?.enabled ? [{ name: "Chemins des Parcs (Région Sud)", use: "Itinéraires à pied des parcs du Queyras, du Verdon, des Préalpes d’Azur et des Baronnies provençales, à la demande : nom, tracé, longueur et niveau annoncés, conseil permanent, date de la fiche. Les fiches venues d’un tiers sont écartées. Relais du serveur d’AlpiSafe. Conditions lues le 28/12/2026", provider: "Parcs naturels régionaux de Provence-Alpes-Côte d’Azur, sur DataSud", licence: "Licence Ouverte 2.0, source et date à citer", href: "https://www.data.gouv.fr/datasets/parcs-naturels-regionaux-itineraires-de-randonnees-a-pied-a-velo-a-vtt-et-a-cheval-publie-dans-chemins-des-parcs" }] : []),
  ...(providers.routes.hg?.enabled ? [{ name: "PDIPR de la Haute-Garonne", use: "Itinéraires inscrits au plan départemental, à la demande : nom et tracé. Seuls les GR et les PR sont repris : ni les parcours à vélo ou à cheval, ni les autres types du jeu. La date est celle de la dernière mise à jour du jeu entier. Relais du serveur d’AlpiSafe. Conditions lues le 28/12/2026", provider: "Conseil départemental de la Haute-Garonne, Direction de la transition écologique", licence: "Licence Ouverte 2.0, source et date à citer", href: "https://data.haute-garonne.fr/explore/dataset/itineraires-promenades-randonnees-haute-garonne/" }] : []),
  ...(providers.routes.nav?.enabled ? [{ name: "GR 11 en Navarre", use: "Étapes du GR 11 : nom, tracé, longueur annoncée, date de la couche, lien vers la fiche de la fédération. Fichier préparé à l’avance : rien ne part chez l’éditeur. Conditions lues le 28/12/2026", provider: "Fuente de los datos: SITNA – Gobierno de Navarra. Información geográfica propiedad del Gobierno de Navarra ; información proporcionada por la Federación Navarra de Deportes de Montaña y Escalada", licence: "CC BY 4.0", href: "https://idena.navarra.es/metadata/spaSITNADOTACI_Lin_GR11.xml" }] : []),
  ...(providers.routes.ch.enabled ? [
    { name: "La Suisse à pied", use: "Itinéraires officiels de randonnée de Suisse et du Liechtenstein, à la demande : numéro, nom, tracé de l’itinéraire choisi et date d’état de la couche. Mise à jour annuelle", provider: "OFROU, cantons et SuisseMobile, service geo.admin.ch interrogé depuis ton appareil", licence: "Opendata BY : utilisation libre, source obligatoire", href: "https://www.geocat.ch/geonetwork/srv/api/records/95638869-ef86-4e95-ae60-20e84e8dca8c" },
    { name: "Fermetures et déviations des chemins suisses", use: "Signalements transmis à Suisse Rando, au clic, pour un itinéraire ou ta trace : texte de la source, période et lien. Ni exactitude, ni exhaustivité, ni actualité garanties par l’éditeur", provider: "OFROU, swisstopo, Suisse Rando, SuisseMobile et cantons, service geo.admin.ch interrogé depuis ton appareil", licence: "Opendata BY : utilisation libre, source obligatoire", href: "https://www.geocat.ch/geonetwork/srv/api/records/b440815a-07e5-48db-959d-cb2ca4458f3a" },
  ] : []),
  ...(providers.zones.ch.enabled ? [{ name: "Zones de tranquillité (Suisse)", use: "Zones que ta trace traverse ou touche, à la demande : nom, statut contraignant ou recommandé, règle et période telles que déclarées. Zones des cantons de Vaud, Nidwald, Obwald et Saint-Gall non détaillées (seul le contact avec ton tracé est signalé) ; saisie inégale d’un canton à l’autre", provider: "OFEV et cantons suisses, Liechtenstein, service geo.admin.ch interrogé depuis ton appareil", licence: "Gratuit à usage raisonnable, mention de la source (conditions de l’IFDG et de chaque canton)", href: "https://www.geodienste.ch/services/wildruhezonen" }] : []),
  ...(providers.zones.fr.enabled ? [{ name: "Réserves et cœurs de parcs (France)", use: "Réserves naturelles nationales et de Corse, cœurs de parcs nationaux que ta trace traverse ou touche, à la demande : nom, type et lien. Ni règles, ni périodes", provider: "Muséum national d’Histoire naturelle, par API Carto de l’IGN interrogée depuis ton appareil", licence: "Licence Ouverte (Etalab), source à citer", href: "https://inpn.mnhn.fr/legal" }] : []),
  ...(providers.zones.frWfs.enabled ? [{ name: "Arrêtés de biotope et autres réserves (France)", use: "Arrêtés de protection de biotope, réserves naturelles régionales, réserves nationales de chasse et de faune sauvage et réserves biologiques que ta trace traverse ou touche, à la demande : nom, date du contour et fiche. Contours indicatifs, sans règle ni période", provider: "Muséum national d’Histoire naturelle (PatriNat), par la Géoplateforme de l’IGN interrogée depuis ton appareil", licence: "Licence Ouverte (Etalab), source à citer", href: "https://inpn.mnhn.fr/legal" }] : []),
  ...(providers.zones.ch.enabled ? [{ name: "Districts francs (Suisse)", use: "Districts francs fédéraux que ta trace traverse ou touche, à la demande : nom, type de protection déclaré et fiche (révision 2023)", provider: "Office fédéral de l’environnement, service geo.admin.ch interrogé depuis ton appareil", licence: "Opendata BY, mention de la source", href: "https://www.geocat.ch/geonetwork/srv/api/records/200a2d0e-afe1-45d8-aeaf-ea3621cc6afe" }, { name: "Avis de tir (Suisse)", use: "Zones de danger des places de tir que ta trace traverse ou touche, à la demande : jours de tir annoncés, téléphone et bulletin officiel. Une place sans date n’est pas une place sans tir", provider: "Armée suisse, service geo.admin.ch interrogé depuis ton appareil", licence: "Opendata BY, mention de la source", href: "https://www.geocat.ch/geonetwork/srv/api/records/49b2cd7e-8513-4c8f-b3e6-ca8cd922b1cc" }] : []),
  ...(providers.zones.vorarlberg.enabled ? [{ name: "Zones de tranquillité (Vorarlberg)", use: "Zones que ta trace traverse ou touche, à la demande : nom, période recopiée de la source, date et numéro de la décision. Couche demandée en entier par le serveur d’AlpiSafe, seuls les champs affichés sont transmis", provider: "Land Vorarlberg (VoGIS)", licence: "CC BY 4.0", href: "https://www.data.gv.at/katalog/datasets/05b8c3ca-5fe2-4f8d-9c8a-8b3a63ad2cbe" }] : []),
  ...(providers.zones.bolzano.enabled ? [{ name: "Parcs (Tyrol du Sud)", use: "Parcs naturels et parc national que ta trace traverse ou touche, à la demande : nom et texte officiel. Ni zones de tranquillité ni périodes, contours sans date", provider: "Province autonome de Bolzano, service interrogé depuis ton appareil", licence: "CC0", href: "https://data.civis.bz.it/it/dataset/parchi-naturali-e-parco-nazionale" }] : []),
  ...(providers.zones.spain.enabled ? [{ name: "Espaces protégés (Pyrénées espagnoles)", use: "Parcs, réserves et monuments naturels de Navarre, d’Aragon et de Catalogne, et sites naturels d’intérêt national de Catalogne, au nord du 42e parallèle, que ta trace traverse ou touche, à la demande : nom et appellation, sans règle d’accès. Espaces déclarés jusqu’à décembre 2025. Contours reprojetés et simplifiés par AlpiSafe, indicatifs", provider: "Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO) ; liens vers les textes de déclaration de Navarre : SITNA – Gobierno de Navarra", licence: "CC BY 4.0", href: "https://www.miteco.gob.es/es/biodiversidad/servicios/banco-datos-naturaleza/informacion-disponible/enp_descargas.html" }] : []),
  ...(webcamsConfigured ? [{ name: "Windy Webcams", use: "Images d’aperçu de webcams autour d’un point, à la demande, avec leur date", provider: "Webcams provided by windy.com (Windyty, SE), images des propriétaires de webcams", licence: "Conditions de l’API Webcams, offre gratuite : mention imposée, publicité possible, aucune redistribution", href: "https://api.windy.com/webcams/terms" }] : []),
  { name: "Mapterhorn", use: "Relief 3D, ombrage, courbes de niveau, orientation des versants (calculée par AlpiSafe sur ce relief, pentes de 25° et plus), pentes de plus de 30° pour tout l’arc alpin (calculées de même, finesse variable selon la région), relief illustré de l’accueil", provider: "Modèles de terrain publics (Copernicus et services nationaux)", licence: "Licences des sources d’origine", href: "https://mapterhorn.com/attribution" },
  { name: "GLAMOS", use: "Contours des glaciers de Suisse en 1973 et 2023, simplifiés à 25 m, par-dessus la carte, au clic seulement", provider: "GLAMOS (2026). Swiss Glacier Inventory 2023, release 2026, doi:10.18750/inventory.2023.r2026 ; inventaire 1973 : Müller, Caflisch & Müller (1976), repris par GLAMOS", licence: "CC BY 4.0", href: "https://doi.glamos.ch" },
  {
    name: "GLAMOS",
    use: (
      <>
        Recul mesuré du front de 156 glaciers suisses, dans le Briefing et la fiche de sortie, pour les glaciers proches de la trace. Tableau des 156 glaciers : <Link href="/fr/climat/glaciers-suisses">Recul des glaciers suisses</Link>.
      </>
    ),
    provider: "GLAMOS (2025). Swiss Glacier Length Change, release 2025, doi:10.18750/lengthchange.2025.r2025",
    licence: "Contradiction : page DOI CC BY 4.0, en-tête du CSV « scientific and non-commercial use » ; prototype privé sans revenu ; à faire confirmer par GLAMOS avant toute ouverture publique",
    href: "https://doi.glamos.ch",
  },
  { name: "Inventaires des glaciers du Haut-Adige", use: "Contours et surfaces des glaciers en 1997 et 2017 (contours simplifiés à 25 m), dans le Briefing et la fiche de sortie, pour les glaciers proches de la trace", provider: "Galos, S. P., Klug, C., Dinale, R. (2023). The homogenized glacier inventories for South Tirol 1997-2005-2017. Zenodo. doi:10.5281/zenodo.7615565", licence: "CC BY 4.0", href: "https://doi.org/10.5281/zenodo.7615565" },
];

/** Un document peut porter plusieurs échelles : il n'est cité qu'une fois. */
const GRADING = [...new Map(SCALES.map((scale) => [scale.url, scale])).values()];

/** Pays et régions déjà couverts par un bulletin d'avalanche officiel : les autres restent « pas encore branché ». */
const COVERED_AVALANCHE = [
  bulletinAvailable && "de Suisse", braConfigured && "de France", euregioAvailable && "du Tyrol, du Haut-Adige, du Trentin et de Carinthie",
  ainevaAvailable && "du Piémont, de la Vallée d’Aoste, de Lombardie, de Vénétie, du Frioul et des Marches", aranAvailable && "du Val d’Aran",
].filter(Boolean);

/** Sources lues sans relais : allumées ou éteintes, AlpiSafe n'en sait pas plus. */
const BROWSER_ENABLED = {
  "open-meteo": providers.weather.enabled,
  dwd: providers.dwdWms.enabled,
  eumetsat: providers.eumetview.enabled,
  gibs: providers.gibs.enabled,
  rainviewer: providers.rainviewer.enabled,
  meteoswiss: providers.meteoSwiss.enabled,
};

export default function SourcesPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Sources", path: "/fr/sources" }])} />
      <TextPage
        title="Sources et données"
        lede="D’où vient chaque donnée affichée, vérifié du 29 novembre au 8 décembre 2026."
        summary={[
          { id: "tableau", label: "Les sources" },
          { id: "cotation", label: "Échelles de cotation" },
          { id: "part", label: "Ce qui part, et quand" },
          { id: "etat", label: sourceHealthTexts.summaryLabel },
          { id: "garanties", label: "Ce qu’elles ne garantissent pas" },
          { id: "branche", label: "Pas encore branché" },
        ]}
      >
        <section id="tableau" aria-label="Tableau des sources">
        <div className="table-scroll" tabIndex={0} aria-label="Tableau des sources, défilement horizontal">
          <table>
            <thead><tr><th scope="col">Source</th><th scope="col">Ce qu’elle affiche</th><th scope="col">Producteur</th><th scope="col">Licence</th></tr></thead>
            <tbody>
              {SOURCES.map((source) => (
                <tr key={source.href + source.provider}>
                  <th scope="row"><a href={source.href} rel="noopener">{source.name}</a></th>
                  <td>{source.use}</td><td>{source.provider}</td><td>{source.licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {providers.eumetview.enabled && (
          <p className="hint">
            Nuages : images d’EUMETSAT sous licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" rel="noopener">CC BY 4.0</a> ; AlpiSafe les reprojette et les rend à moitié transparentes, d’où « modifiées ».
          </p>
        )}
        </section>
        <section aria-labelledby="cotation">
        <h2 id="cotation">Échelles de cotation</h2>
        <p>Lues le 30 novembre 2026 dans le document de leur éditeur. AlpiSafe résume les degrés avec ses mots et renvoie au texte publié ; il ne cote aucun itinéraire lui-même.</p>
        <ul>
          {GRADING.map((scale) => (
            <li key={scale.url}><a href={scale.url} rel="noopener">{scale.name}</a>, {scale.publisher}, {scale.dated}.</li>
          ))}
        </ul>
        </section>
        <section aria-labelledby="part">
        <p className="hint">Chaque demande part avec l’adresse de connexion, comme toute requête web. Ni ta trace ni ta position ne sont jointes, sauf quand c’est écrit ci-dessous.</p>
        <h2 id="part">Ce qui part quand tu cherches un lieu</h2>
        <p>
          Rien ne part pendant que tu tapes. Au lancement de la recherche, le texte tapé est envoyé au seul service choisi, l’IGN ou Photon.
          {providers.routes.c2c.enabled && " Il part aussi chez camptocamp, par le serveur d’AlpiSafe, pour chercher jusqu’à dix itinéraires dont le nom correspond."}
          {" "}AlpiSafe n’enregistre pas tes recherches.
          {providers.routes.c2c.enabled && <> <More label="Recherche d’itinéraires">Le texte figure dans l’adresse demandée au serveur d’AlpiSafe, que son hébergeur peut journaliser, et la réponse y reste une heure en mémoire.</More></>}
        </p>
        <h2>Ce qui part quand tu demandes la météo</h2>
        <p>Poser un point n’envoie rien. À la demande de la prévision, ses coordonnées (arrondies à une dizaine de mètres) partent chez Open-Meteo ; dans le comparateur d’itinéraires, au clic, ce sont celles du point haut de chaque itinéraire comparé, avec son altitude. AlpiSafe ne garde pas le point. <More label="Journaux d’Open-Meteo">Selon ses <a href="https://open-meteo.com/en/terms" rel="noopener">conditions</a> (lues le 30 novembre 2026), les journaux de son service gratuit peuvent contenir les coordonnées et l’adresse IP, et sont effacés après 90 jours.</More></p>
        {providers.refuges.enabled && (
          <>
            <h2>Ce qui part quand tu cherches un refuge</h2>
            <p>Rien ne part sans que tu lances la recherche. Un rectangle autour du centre de la carte, ou de ta trace avec 3 km de marge, est envoyé à refuges.info, puis le numéro de chaque fiche que tu ouvres. Les textes viennent de contributeurs : AlpiSafe ne les a pas vérifiés, et un refuge ouvert ne dit rien de l’état de son accès.</p>
          </>
        )}
        {providers.routes.osm.enabled && (
          <>
            <h2>Ce qui part quand tu cherches un parking ou un arrêt</h2>
            <p>Rien ne part sans que tu lances la recherche. Un seul point est envoyé à Overpass, arrondi à une dizaine de mètres : le départ de ta trace (son premier point, pas le reste) ou le centre de la carte. Si ta trace commence à ta porte, ce départ est près de chez toi. Les arrêts de transport, cherchés à part, envoient le même point, à moins de 1,5 km : nom, type, lignes rattachées, réseau, exploitant, site et date sont repris, ni horaires ni temps d’accès.</p>
            <p>La demande passe par le serveur d’AlpiSafe : le service Overpass ne voit pas ton adresse de connexion, mais il peut garder la demande, donc le point ou le rectangle cherché, dans ses journaux (14 jours chez ovp.dresel.systems). Une erreur sur la carte ? <a href="https://www.openstreetmap.org/fixthemap" rel="noopener">Signale-la à OpenStreetMap</a>.</p>
          </>
        )}
        {providers.departures.enabled && (
          <>
            <h2>Ce qui part quand tu demandes les départs d’un arrêt suisse</h2>
            <p>Rien ne part à l’ouverture du bloc. À « Demander les départs », ton navigateur envoie à transport.opendata.ch la position de l’arrêt choisi, puis le numéro suisse de l’arrêt et le jour demandé, jamais ta trace ni ta position. Le service, hébergé en Suisse, note l’heure, ton adresse IP, la demande complète (position comprise) et ton navigateur, et garde ce journal 30 jours ; la liste des tableaux demandés, sans lien avec toi, est effacée après 35 jours (<a href="https://transport.opendata.ch/privacy.html" rel="noopener">sa page de confidentialité</a>, lue le 28/12/2026). La page garde la réponse en mémoire jusqu’à sa fermeture.</p>
          </>
        )}
        {(providers.bisonFute.enabled || providers.ignRoads.enabled || providers.bolzanoRoads.enabled || navarreEnabled) && (
          <>
            <h2>Ce qui part quand tu cherches les routes et les cols</h2>
            <p>Rien ne part sans que tu lances la recherche, et seules les sources du secteur de ton départ sont lues. En France, le fichier de Bison Futé est lu par le serveur d’AlpiSafe, qui ne reçoit aucun point, et ton navigateur envoie à l’IGN un rectangle d’environ 60 km autour du départ, arrondi à environ 1 km. Près de la province de Bolzano, ton navigateur lit toutes les annonces chez Open Data Hub. Autour de la Navarre, le serveur d’AlpiSafe lit le fichier de toute la région, sans recevoir ton point. Les restrictions d’OpenStreetMap sont dans un fichier servi par AlpiSafe et cherchées sur ton appareil : aucun point ne part.</p>
          </>
        )}
        {Object.values(providers.zones).some((source) => source.enabled) && (
          <>
            <h2>Ce qui part quand tu cherches les zones protégées</h2>
            <p>Rien ne part sans que tu lances la recherche. Le rectangle qui entoure ta trace, arrondi à environ 1 km, est envoyé à l’IGN (couches françaises), à geo.admin.ch (couches suisses) et à la province de Bolzano (Tyrol du Sud), pas les points de ta trace. L’envoi suit des rectangles larges autour de chaque pays : une trace peut partir aussi vers le service d’un autre pays, même loin de sa frontière. L’IGN reçoit ainsi presque toutes les traces de Suisse, et geo.admin.ch celles du Vorarlberg. La couche du Vorarlberg est demandée entière par le serveur d’AlpiSafe, et le fichier des Pyrénées espagnoles est servi entier par AlpiSafe, seulement si le rectangle de ta trace touche leur secteur : la demande le révèle, rien de plus précis. Si ta trace commence à ta porte, ce rectangle contient ton domicile.</p>
          </>
        )}
        {routes && (
          <>
            <h2>Ce qui part quand tu cherches un itinéraire</h2>
            <p>{routes.sent} {routes.kept}</p>
          </>
        )}
        {skitourOn && (
          <>
            <h2>{frSkitour.privacyTitle}</h2>
            <p>{frSkitour.privacy}</p>
          </>
        )}
        {webcamsConfigured && (
          <>
            <h2>Ce qui part quand tu demandes des webcams</h2>
            <p>Rien ne part sans que tu lances la recherche. Le point demandé (centre de la carte, ou lieu choisi dans Météo), arrondi à environ 1 km, est transmis à Windy par le serveur d’AlpiSafe. Les images se chargent ensuite directement chez Windy, qui voit ton adresse de connexion. AlpiSafe ne garde pas les images ; une webcam n’est ni une observation du terrain ni un feu vert.</p>
          </>
        )}
        {braConfigured && (
          <>
            <h2>Comment le bulletin de Météo-France arrive</h2>
            <p>Tu choisis un massif : seul son numéro part, vers le serveur d’AlpiSafe, qui lit le bulletin chez Météo-France, au plus une fois toutes les dix minutes par massif. Le <a href="https://meteofrance.com/meteo-montagne" rel="noopener">bulletin officiel</a> fait foi ; un bulletin expiré n’est pas affiché. <More label="Bulletin de Météo-France">AlpiSafe garde le texte, sans les images, l’enneigement, la neige fraîche ni les sept derniers jours.</More></p>
          </>
        )}
        {bulletinAvailable && (
          <>
            <h2>Comment le bulletin d’avalanche arrive</h2>
            <p>Le serveur d’AlpiSafe lit le bulletin chez le SLF, au plus une fois toutes les dix minutes, et le transmet à ta demande. Ton point ne part nulle part : sa zone est cherchée sur ton appareil. Le <a href="https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/" rel="noopener">bulletin officiel</a> fait foi ; un bulletin expiré n’est pas affiché. <More label="Bulletin du SLF">AlpiSafe retire le balisage du texte, sans la carte, la tendance ni le détail du manteau neigeux.</More></p>
          </>
        )}
        {(ainevaAvailable || aranAvailable) && (
          <>
            <h2>Comment les bulletins d’Italie et du Val d’Aran arrivent</h2>
            <p>Le serveur d’AlpiSafe lit les bulletins chez <a href="https://bollettini.aineva.it" rel="noopener">AINEVA</a> et <a href="https://lauegi.report" rel="noopener">Lauegi</a>, au plus une fois toutes les dix minutes, et les transmet à ta demande. Ton point ne part nulle part : sa zone est cherchée sur ton appareil. Le bulletin officiel fait foi ; un bulletin expiré n’est pas affiché. <More label="Bulletins d’Italie et du Val d’Aran">AlpiSafe retire le balisage du texte, sans l’accroche générale, la météo, les conseils de comportement, les motifs de danger, la taille et la fréquence des avalanches ni les photos. Les zones viennent des contours des micro-régions (licence CC0, <a href="https://gitlab.com/eaws/eaws-regions" rel="noopener">EAWS</a>, simplifiés dans le code d’AlpiSafe).</More></p>
          </>
        )}
        {euregioAvailable && (
          <>
            <h2>Comment le bulletin de l’Euregio et de Carinthie arrive</h2>
            <p>Le serveur d’AlpiSafe lit les bulletins chez avalanche.report, au plus une fois toutes les dix minutes, et les transmet à ta demande. Ton point ne part nulle part : sa zone est cherchée sur ton appareil. Le <a href="https://avalanche.report" rel="noopener">bulletin officiel</a> fait foi ; un bulletin expiré n’est pas affiché. <More label="Bulletin de l’Euregio">AlpiSafe retire le balisage du texte. Les zones viennent des contours des micro-régions (licence CC0, <a href="https://gitlab.com/eaws/eaws-regions" rel="noopener">EAWS</a>, simplifiés dans le code d’AlpiSafe).</More></p>
          </>
        )}
        </section>
        <section aria-labelledby="etat">
        <h2 id="etat">{sourceHealthTexts.title}</h2>
        <p>{sourceHealthTexts.intro}</p>
        <p className="hint">{sourceHealthTexts.scope}</p>
        <SourceHealth labels={{ button: sourceHealthTexts.button, loading: sourceHealthTexts.loading, failed: sourceHealthTexts.failed }} browserEnabled={BROWSER_ENABLED} />
        </section>
        <section aria-labelledby="garanties">
        <h2 id="garanties">Ce que ces données ne garantissent pas</h2>
        <ul>
          <li>Un sentier dessiné n’est pas forcément ouvert ou entretenu.</li>
          <li>Un lieu trouvé par la recherche n’est ni un itinéraire ni un accès vérifié, et un lieu absent des résultats peut exister.</li>
          <li>La finesse du relief change d’un pays à l’autre ; il ne dit rien de la neige ni d’un passage.</li>
          <li>Une pente n’est ni l’état de la neige ni un danger d’avalanche. La carte des pentes ignore les corniches et les petites ruptures, et une zone sans couleur n’est pas sans risque.</li>
          <li>Une prévision est un calcul sur une maille de quelques kilomètres, sans garantie : ni une mesure, ni le temps sur une arête, ni un feu vert.</li>
          {routes && <li>{routes.guarantee}</li>}
          <li>Les glaciers affichés peuvent dater de plusieurs années et surestimer ou sous-estimer leur étendue actuelle.</li>
        </ul>
        </section>
        <section aria-labelledby="branche">
        <h2 id="branche">Pas encore branché</h2>
        <p>Pentes publiées par un institut hors de France, mesures de stations, cartes météo animées, radar, {COVERED_AVALANCHE.length ? `bulletins d’avalanche hors ${COVERED_AVALANCHE.join(", ")}` : "bulletins d’avalanche"}, neige, {webcamsConfigured ? "" : "webcams, "}{providers.refuges.enabled && providers.routes.osm.enabled ? "périodes d’ouverture vérifiées des refuges (seule la période déclarée dans OpenStreetMap est lue), tarifs des refuges" : "périodes d’ouverture et tarifs des refuges"}, {providers.routes.ch.enabled ? "fermetures autres que celles transmises à Suisse Rando pour les chemins de randonnée suisses" : "fermetures"} et fond SCAN 25 ne sont pas disponibles. Aucune de ces informations n’est simulée.</p>
        </section>
        <p><Link className="button button-quiet button-petit" href="/fr/comment-c-est-fait" prefetch={false}>{frCommentCEstFait.elsewhere}</Link></p>
      </TextPage>
      <SiteFooter />
    </>
  );
}
