/**
 * Lecture la moins coûteuse de chaque relais, sans paramètre de visiteur : les mêmes fonctions, donc les mêmes gardes,
 * que les lectures ordinaires. Là où un relais exige un paramètre, la référence est fixée ici.
 */
import { readAinevaBulletin, readAranBulletin, readEuregioBulletin, readSwissBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { braConfigured, readFrenchBulletin } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { readIncidents } from "@/features/meteo-avalanches/avalanches/donnees/incidents-server";
import { readBolzano } from "@/features/meteo-avalanches/meteo/donnees/bolzano-server";
import { readGeosphere } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";
import { readNivo } from "@/features/meteo-avalanches/meteo/donnees/nivo-server";
import { readPiemonte } from "@/features/meteo-avalanches/meteo/donnees/piemonte-server";
import { readSnow } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { readTrentino } from "@/features/meteo-avalanches/meteo/donnees/trentino-server";
import { readTyrol } from "@/features/meteo-avalanches/meteo/donnees/tyrol-server";
import { createHealthCheck } from "@/features/sante-des-sources/donnees/check";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { providers } from "@/shared/providers";

/** Mont-Blanc. */
const BRA_MASSIF = 3;
const AINEVA_REGION = "IT-21";
const INCIDENT_REGION = "AT-07";
/** Passo Rolle. */
const TRENTINO_STATION = "T0103";

export const checkSources = createHealthCheck({
  probes: [
    { id: "slf-bulletin", enabled: providers.avalanche.enabled, read: readSwissBulletin },
    { id: "slf-neige", enabled: providers.snowStations.enabled, read: readSnow.stations },
    { id: "tyrol", enabled: providers.tyrolStations.enabled, read: readTyrol },
    { id: "geosphere", enabled: providers.geosphere.enabled, read: readGeosphere },
    { id: "bolzano", enabled: providers.bolzano.enabled, read: readBolzano },
    { id: "piemont", enabled: providers.piemonte.enabled, read: readPiemonte },
    { id: "trentin", enabled: providers.trentino.enabled, read: () => readTrentino([TRENTINO_STATION]) },
    { id: "nivo", enabled: providers.nivoFr.enabled, read: readNivo },
    { id: "euregio", enabled: providers.euregio.enabled, read: readEuregioBulletin },
    { id: "signalees", enabled: providers.incidents.enabled, read: () => readIncidents(INCIDENT_REGION) },
    { id: "aineva", enabled: providers.aineva.enabled, read: readAinevaBulletin[AINEVA_REGION] },
    { id: "aran", enabled: providers.aran.enabled, read: readAranBulletin },
    { id: "meteofrance-bulletin", enabled: braConfigured, read: () => readFrenchBulletin(BRA_MASSIF) },
    // Chaque demande à Windy entame le quota de la clé : jamais interrogé ici.
    { id: "webcams", enabled: webcamsConfigured },
  ],
});
