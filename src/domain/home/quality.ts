/** Sans carte graphique, le navigateur dessine avec le processeur : l'accueil allège alors son image. */
export const isSoftwareRenderer = (name: string) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
