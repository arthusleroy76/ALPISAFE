import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p><strong>AlpiSafe</strong> est un prototype en cours de développement. Il aide à préparer une sortie : il ne remplace ni l’expérience, ni un guide, ni les bulletins officiels, ni tes décisions sur le terrain.</p>
      <ul>
        <li><Link href="/fr/sources">Sources et données</Link></li>
        <li><Link href="/fr/securite">Sécurité et limites</Link></li>
      </ul>
    </footer>
  );
}
