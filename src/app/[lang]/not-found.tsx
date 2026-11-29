import Link from "next/link";

export default function NotFound() {
  return (
    <div className="prose">
      <h1>Cette page n’est pas sur la carte.</h1>
      <p>Le lien est peut-être ancien. Repars de la <Link href="/fr/carte">carte des Alpes</Link> ou de l’<Link href="/fr">accueil</Link>.</p>
    </div>
  );
}
