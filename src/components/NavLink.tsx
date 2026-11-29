"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children }: { href: "/fr/carte" | "/fr/sources" | "/fr/securite"; children: ReactNode }) {
  const current = usePathname() === href;
  return <Link href={href} aria-current={current ? "page" : undefined}>{children}</Link>;
}
