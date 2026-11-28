// Vigie SEO – mots-clés d'une page, idées de mots-clés (suggestions Google) et analyse des concurrents.
import { audit } from "./crawler.mjs";

// Mots vides français et anglais (ignorés dans le calcul des mots-clés)
const STOP = new Set(`a à au aux avec ce ces cet cette dans de des du elle en et eux il ils je la le les leur leurs lui ma mais me même mes moi mon ne nos notre nous on ou où par pas pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous c d j l m n s t y été être avoir est sont ont fait plus moins très tout tous toute toutes aussi comme donc alors si sans sous entre après avant chez ici là cela ça celle celui ceux dont lors encore déjà chaque autre autres peut peuvent doit faire nbsp
the of and to in for on with at by from or an be is are was were it its this that these those as not you your we our they their he she his her them will can may more most also into over than then there here about which who what when how all any each other such only own same so very just
www http https com org fr html`.split(/\s+/));

// Mots d'interface et de date (boutons, « il y a 3 jours »…) : jamais utiles comme mots-clés
const UI = new Set(`voir lire suite cliquer cliquez ici plus partager publié publiée publiés semaine semaines jour jours mois an ans heure heures minute minutes hier aujourd'hui demain lundi mardi mercredi jeudi vendredi samedi dimanche read more see click share posted ago day days week weeks month months year years hour hours today menu accueil home connexion login cookies cookie filter filtre filtrer apply postuler subscribe membership register inscription abonnement pub publicité newsletter`.split(/\s+/));

const norm = (w) => w.toLowerCase().replace(/[’']/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Expressions les plus fréquentes (1 à 3 mots) d'un texte. */
export function terms(text, limit = 20) {
  const words = String(text || "").replace(/[()\[\]{}«»"“”:;,!?|•·–—\/]+/g, " ").split(/\s+/).map(norm).filter(Boolean).map((w) => w.replace(/^(l|d|j|qu|n|s|c|m|t)'/, ""));
  const counts = new Map();
  const bump = (k) => counts.set(k, (counts.get(k) || 0) + 1);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length > 2 && !STOP.has(w) && !UI.has(w) && !/^\d+$/.test(w)) bump(w);
    for (const n of [2, 3]) {
      const g = words.slice(i, i + n);
      if (g.length < n || STOP.has(g[0]) || STOP.has(g[n - 1]) || g.some((x) => x.length < 2 || /^\d+$/.test(x) || UI.has(x))) continue;
      bump(g.join(" "));
    }
  }
  // Une expression de plusieurs mots vaut plus qu'un mot seul ; on écarte les expressions vues une seule fois
  return [...counts.entries()].filter(([k, c]) => c > 1 || !k.includes(" ") && c > 0)
    .map(([k, c]) => [k, c, c * (1 + (k.split(" ").length - 1) * 0.6)])
    .sort((a, b) => b[2] - a[2])
    // Un mot seul déjà couvert par une expression presque aussi fréquente (« date » dans « date limite ») est retiré
    .filter(([k, c], _, all) => k.includes(" ") || !all.some(([k2, c2]) => k2.includes(" ") && k2.split(" ").includes(k) && c2 >= c * 0.8))
    .slice(0, limit).map(([k, c]) => ({ term: k, count: c }));
}

/** Analyse des mots-clés d'une page déjà analysée par le robot. */
export function pageKeywords(p) {
  const top = p.topTerms || [];
  const inside = (s, k) => (s || "").toLowerCase().includes(k);
  return top.map(({ term, count }) => ({ term, count, density: p.words ? Math.round((count * term.split(" ").length * 1000) / p.words) / 10 : 0,
    inTitle: inside(p.title, term), inH1: (p.h1 || []).some((h) => inside(h, term)), inDescription: inside(p.description, term), inUrl: inside(decodeURIComponent(p.url).replace(/[-_/]/g, " "), term) }));
}

/** Suggestions de recherche Google pour un mot-clé (avec variantes a–z et questions). */
export async function suggestions(seed, { lang = "fr", country = "tg", deep = true } = {}) {
  const ask = async (q) => {
    try {
      const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=${lang}&gl=${country}&q=${encodeURIComponent(q)}`, { headers: { "user-agent": "Mozilla/5.0" } });
      const buf = Buffer.from(await r.arrayBuffer());
      const txt = new TextDecoder(/charset=([\w-]+)/i.exec(r.headers.get("content-type") || "")?.[1] || "utf-8").decode(buf);
      return JSON.parse(txt)[1] || [];
    } catch { return []; }
  };
  const base = seed.trim().toLowerCase();
  const variants = [base];
  if (deep) {
    const qs = lang === "fr" ? ["comment", "où", "quel", "meilleur", "gratuit"] : ["how", "where", "best", "free", "what"];
    variants.push(...qs.map((x) => `${x} ${base}`), ..."abcdefghijklmnoprstuv".split("").map((c) => `${base} ${c}`));
  }
  const out = new Map();
  for (let i = 0; i < variants.length; i += 6) {
    const res = await Promise.all(variants.slice(i, i + 6).map(ask));
    res.forEach((list, j) => list.forEach((s) => { if (!out.has(s)) out.set(s, variants[i + j] === base ? "principale" : variants[i + j].startsWith(base) ? "suite" : "question"); }));
  }
  return [...out.entries()].map(([q, kind]) => ({ q, kind }));
}

/** Analyse d'un site concurrent, comparée à votre propre audit. */
export async function competitor(url, own, maxPages = 60, onProgress) {
  const r = await audit({ start: url, maxPages, concurrency: 3, onProgress });
  const pages = r.pages.filter((p) => p.status === 200 && p.title !== undefined && !p.noindex);
  if (!pages.length) {
    const first = r.pages[0];
    return { url: r.origin, date: r.date, crawled: r.pages.length, error: first ? (first.error ? `Site injoignable (${first.error})` : first.blocked ? "Le robots.txt du site interdit l'exploration" : `Réponse HTTP ${first.status}`) : "Site injoignable" };
  }
  const agg = (list) => {
    const m = new Map();
    for (const p of list) for (const { term, count } of p.topTerms || []) {
      const cur = m.get(term) || { term, count: 0, pages: 0 };
      cur.count += count; cur.pages++; m.set(term, cur);
    }
    return m;
  };
  const theirs = agg(pages);
  const ownPages = (own?.pages || []).filter((p) => p.status === 200 && p.topTerms);
  const mine = agg(ownPages);
  // On retire le nom de la marque concurrente et les textes de gabarit (menus, boutons) présents sur presque toutes ses pages
  const brand = new URL(r.origin).hostname.replace(/^www\./, "").split(".")[0].toLowerCase();
  const boiler = (x) => pages.length >= 10 && x.pages / pages.length > 0.6 && x.count / x.pages < 1.6;
  const top = [...theirs.values()].filter((x) => !x.term.replace(/\s/g, "").includes(brand) && !boiler(x))
    .sort((a, b) => b.pages - a.pages || b.count - a.count);
  const sections = new Map();
  for (const p of pages) {
    const seg = new URL(p.url).pathname.split("/").filter(Boolean)[0] || "(accueil)";
    sections.set(seg, (sections.get(seg) || 0) + 1);
  }
  const schema = new Map();
  for (const p of pages) for (const t of new Set((p.jsonld || []).flat())) schema.set(t, (schema.get(t) || 0) + 1);
  const avg = (list, k) => Math.round(list.reduce((t, p) => t + (p[k] || 0), 0) / Math.max(1, list.length));
  return {
    url: r.origin, date: r.date, crawled: r.pages.length, sitemapCount: r.sitemapCount,
    stats: { words: avg(pages, "words"), ms: avg(pages, "ms"), ownWords: avg(ownPages, "words"), ownMs: avg(ownPages, "ms"),
      withDescription: pages.filter((p) => p.description).length, pages: pages.length },
    sections: [...sections.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([s, n]) => ({ section: s, pages: n })),
    schema: [...schema.entries()].sort((a, b) => b[1] - a[1]).map(([type, n]) => ({ type, pages: n })),
    topTerms: top.slice(0, 40).map((x) => ({ ...x, yours: mine.get(x.term)?.pages || 0 })),
    gap: top.filter((x) => !mine.has(x.term) && x.pages >= 2).slice(0, 30),
    titles: pages.slice(0, 40).map((p) => ({ url: p.url, title: p.title, h1: (p.h1 || [])[0] || "", words: p.words })),
  };
}
