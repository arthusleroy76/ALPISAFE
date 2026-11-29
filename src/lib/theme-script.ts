export const THEME_KEY = "alpisafe:theme";

/** Appliqué avant le premier affichage pour éviter un éclair clair en mode sombre. */
export const themeScript = `try{var t=JSON.parse(localStorage.getItem("${THEME_KEY}"));if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
