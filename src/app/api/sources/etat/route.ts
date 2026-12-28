import { connection } from "next/server";
import { checkSources } from "@/features/sante-des-sources/donnees/relays";

/** État des sources relayées, vu par ce serveur : aucun paramètre n'est lu, seuls des états et des heures sortent. */
export async function GET() {
  // Jamais figé au build : la vérification se fait à la demande.
  await connection();
  return Response.json(await checkSources(), { headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
