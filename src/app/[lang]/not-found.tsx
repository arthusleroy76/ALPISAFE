import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Erreur 404</p>
        <h1>Cette page n’est pas sur la carte.</h1>
      </header>
      <section className="paper">
        <p>Le lien est peut-être ancien. Repars de la <Link href="/fr/carte">carte des Alpes</Link> ou de l’<Link href="/fr">accueil</Link>.</p>
      </section>
    </div>
  );
}
