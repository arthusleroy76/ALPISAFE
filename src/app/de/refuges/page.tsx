import { RefugesPage, refugesMetadata } from "@/features/refuges/composants/catalogue/RefugesPage";

export const metadata = refugesMetadata("de");

export default function Page() {
  return <RefugesPage locale="de" />;
}
