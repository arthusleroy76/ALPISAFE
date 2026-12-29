import { escapeMarkup as esc } from "./markup";

export const p = (text: string, kind = "") => `<p${kind && ` class="${kind}"`}>${esc(text)}</p>`;
export const list = (items: string[]) => (items.length ? `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : "");
export const section = (title: string, ...body: string[]) => `<section><h2>${esc(title)}</h2>${body.join("")}</section>`;
