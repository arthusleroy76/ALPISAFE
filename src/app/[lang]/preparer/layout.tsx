import { Suspense } from "react";
import { PrepBar } from "@/features/preparation-sorties/composants/parcours/PrepBar";
import { PrepProvider } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import "@/features/preparation-sorties/preparer.css";

export default function PrepareLayout({ children }: LayoutProps<"/[lang]/preparer">) {
  return (
    <PrepProvider>
      <div className="prep">
        {children}
        {/* La barre dépend de l'adresse : isolée, elle ne retarde pas le contenu. */}
        <Suspense fallback={null}><PrepBar /></Suspense>
      </div>
    </PrepProvider>
  );
}
