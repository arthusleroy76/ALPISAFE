import type { IconName } from "@/components/ui/Icon";

/** Du plus spécifique au plus général : un itinéraire « rando et ski » montre le ski. Une activité inconnue garde le repli générique. */
const ORDER: Array<[activity: string, icon: IconName]> = [
  ["skitouring", "skiTouring"],
  ["ice_climbing", "iceClimbing"],
  ["mountain_climbing", "mountaineering"],
  ["snow_ice_mixed", "mountaineering"],
  ["via_ferrata", "viaFerrata"],
  ["rock_climbing", "climbing"],
  ["snowshoeing", "snowshoe"],
  ["mountain_biking", "mountainBike"],
  ["hiking", "hiking"],
];

export const activityIconOf = (activities: readonly string[]): IconName =>
  ORDER.find(([activity]) => activities.includes(activity))?.[1] ?? "routeGeneric";
