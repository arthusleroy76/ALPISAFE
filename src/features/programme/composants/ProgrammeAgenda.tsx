"use client";

import { AgendaAdd } from "@/features/agenda/composants/AgendaAdd";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { programmeAgenda } from "../logique/agenda";
import type { Programme } from "../logique/programme";

export default function ProgrammeAgenda({ programme, weather }: { programme: Programme; weather: boolean }) {
  const event = programmeAgenda(programme, localDay(new Date()), window.location.origin, weather);
  return event && <AgendaAdd event={event} />;
}
