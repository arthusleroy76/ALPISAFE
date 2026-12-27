import { TranslatedLayout } from "@/features/refuges/composants/catalogue/TranslatedLayout";
import { rootMetadata, rootViewport } from "@/ui/layout/RootDocument";

export const metadata = rootMetadata;
export const viewport = rootViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <TranslatedLayout locale="en">{children}</TranslatedLayout>;
}
