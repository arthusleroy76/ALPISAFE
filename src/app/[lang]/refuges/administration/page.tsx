import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminRefuges } from "@/features/refuges/composants/administration/AdminRefuges";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { providers } from "@/shared/providers";
import { pageMetadata } from "@/shared/seo/site";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import NotFound from "../../not-found";
import "@/features/refuges/administration.css";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/refuges/administration", title: t.neutralTitle, description: t.neutralDescription }),
  robots: { index: false, follow: false },
};

export default function AdministrationPage() {
  if (!providers.guardians.enabled) notFound();
  return (
    <>
      <AdminRefuges notFoundScreen={<NotFound />} />
      <SiteFooter />
    </>
  );
}
