"use client";

import { useEffect, useState } from "react";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { bookingLink, type Booking } from "@/features/refuges/logique/booking";
import { areaAroundCenter } from "@/features/refuges/logique/refuges";
import { refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { BookingLink } from "./catalogue/BookingLink";

const catalogue = createCatalogue();

/** refuges.info ne dit ni le pays ni le site du refuge : le lien vient de la même fiche dans le catalogue. */
export default function RefugeBooking({ hut }: { hut: { id: number; lat: number; lng: number } }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const { id, lat, lng } = hut;
  useEffect(() => {
    let cancelled = false;
    void catalogue.area(areaAroundCenter({ lat, lng })).then((answer) => {
      if (cancelled || answer.status !== "ok") return;
      const found = answer.structures.find((structure) => structure.references.some((r) => r.source === "refuges.info" && r.ref === String(id)));
      if (found) setBooking(bookingLink(found, localDay(new Date())));
    });
    return () => {
      cancelled = true;
    };
  }, [id, lat, lng]);
  return booking && <p className="stack"><BookingLink booking={booking} words={refugeLabels.booking} limits /></p>;
}
