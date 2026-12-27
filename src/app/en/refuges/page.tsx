import { RefugesPage, refugesMetadata } from "@/features/refuges/composants/catalogue/RefugesPage";

export const metadata = refugesMetadata("en");

export default function Page() {
  return <RefugesPage locale="en" />;
}
