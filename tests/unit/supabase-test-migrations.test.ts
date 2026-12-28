import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { applyMigration, controler, createEmptyDatabase, createMigratedDatabase, MIGRATIONS } from "./supabase-test-base-pglite";

const problemes = async (db: PGlite) => (await controler(db)).filter((ligne) => ligne.resultat !== "OK").map((ligne) => ligne.controle);

describe("les migrations sur une base Supabase neuve", () => {
  it("sont les six attendues, dans l'ordre du nom", () => {
    expect(MIGRATIONS.map((file) => file.replace("supabase/migrations/", ""))).toEqual([
      "20261217000000_sorties.sql",
      "20261217010000_supprimer_mon_compte.sql",
      "20261217020000_suppression_mot_de_passe_recent.sql",
      "20261218000000_partage_en_direct.sql",
      "20261227000000_refuges_gardiens.sql",
      "20261228000000_refuges_demandes.sql",
    ]);
  });

  it("passent depuis une base vide, chacune avec ce que les précédentes ont créé, puis se rejouent", async () => {
    const db = await createEmptyDatabase();
    for (const file of [...MIGRATIONS, ...MIGRATIONS]) await expect(applyMigration(db, file), file).resolves.toBeUndefined();
    expect(await problemes(db)).toEqual([]);
    const { rows } = await db.query("select jobname, schedule from cron.job");
    expect(rows).toEqual([{ jobname: "purger-partages-expires", schedule: "0 * * * *" }]);
  }, 60_000);

  it("le contrôle voit la suppression de compte revenue en arrière quand le fichier 2 est rejoué après le 3", async () => {
    const db = await createMigratedDatabase();
    await applyMigration(db, MIGRATIONS[1]);
    expect(await problemes(db)).toEqual(["Suppression de compte : mot de passe redemandé", "Bilan"]);
  }, 60_000);
});
