// Permet à un script Node d'importer le code de l'application : alias `@/` et imports sans extension.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

const SRC = new URL("../../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const local = specifier.startsWith("@/") ? new URL(specifier.slice(2), SRC)
      : specifier.startsWith(".") && context.parentURL?.endsWith(".ts") ? new URL(specifier, context.parentURL) : null;
    const file = local && [`${local.href}.ts`, `${local.href}/index.ts`].find((path) => existsSync(new URL(path)));
    return nextResolve(file || specifier, context);
  },
});
