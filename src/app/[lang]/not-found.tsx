import Link from "next/link";
import { TextPage } from "@/ui/layout/TextPage";

export default function NotFound() {
  return (
    <TextPage title="Cette page n’est pas sur la carte.">
      <p>Le lien est peut-être ancien. Repars de la <Link href="/fr/carte">carte des Alpes</Link> ou de l’<Link href="/fr">accueil</Link>.</p>
    </TextPage>
  );
}
