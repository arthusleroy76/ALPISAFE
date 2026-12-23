import { Suspense } from "react";
import { PrepBar } from "@/components/prepare/PrepBar";
import { PrepProvider } from "@/components/prepare/PrepContext";
import "./preparer.css";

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
