"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentProps } from "react";

type IntentLinkProps = Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: string };

/**
 * Lien qui ne précharge la page visée qu'au survol, au focus clavier ou au toucher, jamais à son simple
 * affichage. Le préchargement par défaut de `next/link` part dès que le lien est à l'écran : sur l'accueil,
 * il tirait tout le JavaScript de la carte (~190 Ko) à un moment qui dépend de la machine.
 */
export function IntentLink({ href, onPointerEnter, onFocus, onTouchStart, ...rest }: IntentLinkProps) {
  const router = useRouter();
  const done = useRef(false);
  const warm = () => {
    if (done.current) return;
    done.current = true;
    router.prefetch(href);
  };
  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      onPointerEnter={(event) => { warm(); onPointerEnter?.(event); }}
      onFocus={(event) => { warm(); onFocus?.(event); }}
      onTouchStart={(event) => { warm(); onTouchStart?.(event); }}
    />
  );
}
