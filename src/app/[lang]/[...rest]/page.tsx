import { notFound } from "next/navigation";

export function generateStaticParams() {
  return [{ rest: ["introuvable"] }];
}

export default function CatchAll() {
  notFound();
}
