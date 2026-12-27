import { RefugesPage, refugesMetadata } from "@/features/refuges/composants/catalogue/RefugesPage";

export const metadata = refugesMetadata("es");

export default function Page() {
  return <RefugesPage locale="es" />;
}
