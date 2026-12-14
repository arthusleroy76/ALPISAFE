import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/mentions-legales",
  title: "Mentions légales",
  description: "Qui publie AlpiSafe, comment le contacter et qui héberge le site.",
});

/** Adresse provisoire, donnée par la personne le 14/12/2026 en attendant une adresse dédiée. */
const CONTACT = "arthusleroy76@gmail.com";

export default function LegalPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Mentions légales", path: "/fr/mentions-legales" }])} />
      <TextPage
        eyebrow="Mentions légales"
        title="Mentions légales"
        lede="Qui publie AlpiSafe, comment le contacter et qui héberge le site."
        notice={<p className="notice notice-warn">Texte provisoire du prototype, à faire relire avant toute ouverture au public.</p>}
        summary={[{ id: "editeur", label: "Qui publie" }, { id: "contact", label: "Contact" }, { id: "hebergeur", label: "Hébergeur" }]}
      >
        <section aria-labelledby="editeur">
          <h2 id="editeur">Qui publie</h2>
          <p>AlpiSafe est publié par un particulier, à titre non professionnel, qui a choisi de ne pas afficher son nom ni son adresse, comme le droit français le permet. Il les a communiqués à l’hébergeur.</p>
        </section>
        <section aria-labelledby="contact">
          <h2 id="contact">Contact</h2>
          <p><a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
        </section>
        <section aria-labelledby="hebergeur">
          <h2 id="hebergeur">Hébergeur</h2>
          <p>Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. <a href="https://vercel.com">vercel.com</a></p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
