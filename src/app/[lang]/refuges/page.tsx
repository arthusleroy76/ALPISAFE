import { RefugesPage, refugesMetadata } from "@/features/refuges/composants/catalogue/RefugesPage";

export const metadata = refugesMetadata("fr");

export default function Page() {
  return <RefugesPage locale="fr" />;
}
