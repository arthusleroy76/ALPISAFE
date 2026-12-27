import { RefugesPage, refugesMetadata } from "@/features/refuges/composants/catalogue/RefugesPage";

export const metadata = refugesMetadata("it");

export default function Page() {
  return <RefugesPage locale="it" />;
}
