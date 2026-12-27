/**
 * Textes français du catalogue Refuges & Abris, pour Préparer. La page du catalogue reçoit ceux de sa langue
 * (`refuges/texts.ts`). Les noms des lieux et les valeurs des sources ne sont jamais traduits.
 */
import { fr } from "./refuges/fr";
import { refugesTexts } from "./refuges/texts";

export const { refugeLabels, catalogueTexts, officialTexts } = refugesTexts(fr, "fr");
