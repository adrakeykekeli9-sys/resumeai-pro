// Vigie SEO – robot d'audit : explore un site, mesure chaque page et liste les problèmes.
import * as cheerio from "cheerio";
import { terms, pageKeywords } from "./insights.mjs";

const UA = "VigieSEO/1.0 (+audit personnel)";

async function fetchPage(url, timeoutMs = 20000) {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: { "user-agent": UA, accept: "text/html,*/*" } });
    const headers = Object.fromEntries(res.headers.entries());
    const type = headers["content-type"] || "";
    let body = "";
    if (type.includes("html") || type.includes("xml") || type.includes("text")) {
      // Respecte l'encodage annoncé (en-tête ou balise meta), sinon UTF-8 : évite les « C�te d'Ivoire »
      const buf = Buffer.from(await res.arrayBuffer());
      let cs = (/charset=["']?([\w-]+)/i.exec(type) || [])[1];
      if (!cs) cs = (/<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString("latin1")) || [])[1];
      try { body = new TextDecoder(cs || "utf-8").decode(buf); } catch { body = new TextDecoder("utf-8").decode(buf); }
    }
    return { url, status: res.status, headers, body, ms: Date.now() - t0, location: headers.location ? new URL(headers.location, url).href : null };
  } catch (e) {
    return { url, status: 0, headers: {}, body: "", ms: Date.now() - t0, error: e.name === "AbortError" ? "délai dépassé" : String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

function normalize(href, base) {
  try {
    const u = new URL(href, base);
    if (!/^https?:$/.test(u.protocol)) return null;
    u.hash = "";
    return u.href;
  } catch { return null; }
}

function parseRobots(txt) {
  // Règles du groupe « User-agent: * » (suffisant pour un audit personnel).
  const rules = [];
  let applies = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, k, v] = m;
    if (/^user-agent$/i.test(k)) applies = v.trim() === "*";
    else if (applies && /^(dis)?allow$/i.test(k) && v) rules.push({ allow: /^allow$/i.test(k), path: v.trim() });
  }
  const sitemaps = [...txt.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]);
  return {
    sitemaps,
    blocked(pathname) {
      let best = null;
      for (const r of rules) if (pathname.startsWith(r.path) && (!best || r.path.length > best.path.length)) best = r;
      return best ? !best.allow : false;
    },
  };
}

async function readSitemap(url, seen = new Set(), depth = 0) {
  if (seen.has(url) || depth > 2) return [];
  seen.add(url);
  const r = await fetchPage(url);
  if (r.status !== 200) return [];
  const locs = [...r.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  if (/<sitemapindex/i.test(r.body)) {
    const out = [];
    for (const l of locs.slice(0, 20)) out.push(...(await readSitemap(l, seen, depth + 1)));
    return out;
  }
  return locs;
}

function analyse(page, origin) {
  // Un espace avant chaque balise pour que les mots de deux éléments voisins ne soient pas collés
  const $ = cheerio.load(page.body.replace(/</g, " <"));
  const out = {};
  out.title = $("head > title").first().text().trim();
  out.description = ($('meta[name="description"]').attr("content") || "").trim();
  out.h1 = $("h1").map((_, e) => $(e).text().replace(/\s+/g, " ").trim()).get();
  out.canonical = $('link[rel="canonical"]').attr("href") ? normalize($('link[rel="canonical"]').attr("href"), page.url) : null;
  out.robots = ($('meta[name="robots"]').attr("content") || "").toLowerCase() + " " + (page.headers["x-robots-tag"] || "").toLowerCase();
  out.noindex = /noindex/.test(out.robots);
  out.lang = $("html").attr("lang") || "";
  out.viewport = $('meta[name="viewport"]').length > 0;
  out.hreflang = $('link[rel="alternate"][hreflang]').map((_, e) => ({ lang: $(e).attr("hreflang"), href: normalize($(e).attr("href"), page.url) })).get();
  // Toutes les balises utiles (affichées dans « Contrôle d'une page »)
  out.tags = {};
  $("meta[name], meta[property]").each((_, e) => { const k = $(e).attr("name") || $(e).attr("property"); if (/^(description|keywords|robots|author|og:|twitter:|article:|msvalidate|google-site)/i.test(k)) out.tags[k] = ($(e).attr("content") || "").slice(0, 300); });
  out.headings = $("h1, h2, h3").map((_, e) => ({ level: e.tagName.toLowerCase(), text: $(e).text().replace(/\s+/g, " ").trim().slice(0, 140) })).get().slice(0, 60);
  out.ogTitle = !!$('meta[property="og:title"]').attr("content");
  out.ogImage = !!$('meta[property="og:image"]').attr("content");
  out.jsonld = [];
  out.jsonldErrors = 0;
  $('script[type="application/ld+json"]').each((_, e) => {
    try {
      const j = JSON.parse($(e).contents().text());
      for (const x of [].concat(j["@graph"] || j)) out.jsonld.push(x["@type"] || "?");
    } catch { out.jsonldErrors++; }
  });
  out.imagesNoAlt = $("img").filter((_, e) => $(e).attr("alt") === undefined).length;
  out.images = $("img").length;
  out.mixed = page.url.startsWith("https:") ? $('img[src^="http:"], script[src^="http:"], link[href^="http:"][rel="stylesheet"], iframe[src^="http:"]').length : 0;
  out.semantic = ["main", "article", "section", "nav", "header", "footer"].filter((t) => $(t).length).length;
  $("script, style, noscript, template").remove();
  const text = ($("main").length ? $("main") : $("body")).text().replace(/\s+/g, " ").trim();
  out.words = text ? text.split(" ").length : 0;
  out.topTerms = terms(`${out.title} ${out.h1.join(" ")} ${text}`, 15);
  out.internal = [];
  out.external = [];
  out.nofollowExternal = 0;
  $("a[href]").each((_, e) => {
    const href = normalize($(e).attr("href"), page.url);
    if (!href) return;
    const rel = ($(e).attr("rel") || "").toLowerCase();
    if (new URL(href).origin === origin) out.internal.push(href);
    else {
      out.external.push(href);
      if (rel.includes("nofollow")) out.nofollowExternal++;
    }
  });
  out.internal = [...new Set(out.internal)];
  out.external = [...new Set(out.external)];
  return out;
}

/**
 * Lance un audit complet.
 * @param {object} opts { start, maxPages, concurrency, onProgress }
 */
export async function audit({ start, maxPages = 200, concurrency = 4, onProgress = () => {} }) {
  const startUrl = normalize(start.includes("://") ? start : `https://${start}`);
  const origin = new URL(startUrl).origin;
  const robotsRes = await fetchPage(`${origin}/robots.txt`);
  const robots = parseRobots(robotsRes.status === 200 ? robotsRes.body : "");
  const sitemapUrls = robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`];
  const inSitemap = new Set();
  for (const s of sitemapUrls) for (const u of await readSitemap(s)) inSitemap.add(normalize(u));

  const pages = new Map(); // url -> données
  const depth = new Map([[startUrl, 0]]);
  const queue = [startUrl, ...[...inSitemap].filter((u) => u && new URL(u).origin === origin)];
  const queued = new Set(queue);
  const inbound = new Map(); // url -> nb de pages qui y renvoient
  const blocked = [];

  async function worker() {
    while (queue.length && pages.size < maxPages) {
      const url = queue.shift();
      if (pages.has(url)) continue;
      if (robots.blocked(new URL(url).pathname)) { blocked.push(url); pages.set(url, { url, blocked: true, status: null }); continue; }
      pages.set(url, { url, pending: true });
      let r = await fetchPage(url);
      const chain = [];
      while (r.status >= 300 && r.status < 400 && r.location && chain.length < 5) {
        chain.push({ from: r.url, status: r.status });
        if (new URL(r.location).origin !== origin) break;
        r = await fetchPage(r.location);
      }
      const p = { url, status: r.status, ms: r.ms, error: r.error || null, redirects: chain, finalUrl: r.url, hsts: !!r.headers["strict-transport-security"], type: r.headers["content-type"] || "", depth: depth.get(url) ?? null, inSitemap: inSitemap.has(url) };
      if (r.status === 200 && p.type.includes("html")) {
        Object.assign(p, analyse(r, origin));
        for (const l of p.internal) {
          inbound.set(l, (inbound.get(l) || 0) + 1);
          if (!queued.has(l) && !/\.(png|jpe?g|gif|svg|webp|pdf|zip|css|js|ico|xml|txt|mp4)(\?|$)/i.test(l)) {
            queued.add(l); queue.push(l);
            if (!depth.has(l)) depth.set(l, (p.depth ?? 0) + 1);
          }
        }
      }
      pages.set(url, p);
      onProgress({ crawled: pages.size, queued: queue.length, max: maxPages, url });
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));

  const list = [...pages.values()].filter((p) => !p.pending);
  // Une page qui n'a pas répondu (coupure réseau, serveur qui se réveille) ou qui a renvoyé une erreur 5xx
  // est réessayée deux fois, seule, avant d'être déclarée en erreur.
  for (const p of list.filter((x) => x.status === 0 || x.status >= 500).slice(0, 50)) {
    for (let k = 0; k < 2 && (p.status === 0 || p.status >= 500); k++) {
      await new Promise((ok) => setTimeout(ok, 1500));
      const again = await fetchPage(p.url, 30000);
      if (again.status && again.status < 500) {
        p.status = again.status; p.ms = again.ms; p.error = null; p.type = again.headers["content-type"] || "";
        if (again.status === 200 && p.type.includes("html")) Object.assign(p, analyse(again, origin));
      }
    }
  }
  // Une page lente peut l'être par hasard (serveur d'audit chargé, réveil de l'hébergeur) :
  // on la remesure seule, une par une, et on garde le meilleur temps.
  for (const p of list.filter((x) => x.status === 200 && x.ms > 1500).slice(0, 30)) {
    const again = await fetchPage(p.url);
    if (again.status === 200) p.ms = Math.min(p.ms, again.ms);
  }
  for (const p of list) p.inbound = inbound.get(p.url) || 0;
  const complete = queue.length === 0; // tout le site a été exploré ?
  return { start: startUrl, origin, date: new Date().toISOString(), maxPages, complete, robotsFound: robotsRes.status === 200, sitemapUrls, sitemapCount: inSitemap.size, blocked, pages: list, issues: computeIssues(list, { inSitemap, complete }) };
}

// ------------------------------------------------------------------ contrôles
export const CHECKS = {
  // id: [gravité, catégorie, libellé, conseil]
  http_error: ["error", "Exploration", "Pages en erreur (4xx ou 5xx)", "Corrigez ou redirigez ces adresses, et retirez les liens qui y mènent."],
  fetch_failed: ["error", "Exploration", "Pages impossibles à charger", "Le serveur ne répond pas ou trop lentement : vérifiez l'hébergement."],
  broken_internal: ["error", "Liens internes", "Pages avec des liens internes cassés", "Remplacez les liens vers des pages qui n'existent plus."],
  no_title: ["error", "Balisage", "Balise title absente", "Chaque page doit avoir un titre unique."],
  dup_title: ["error", "Contenu", "Titres en double", "Donnez un titre différent à chaque page."],
  dup_desc: ["error", "Contenu", "Descriptions en double", "Écrivez une description propre à chaque page."],
  jsonld_invalid: ["error", "Balisage", "Données structurées JSON-LD invalides", "Corrigez la syntaxe JSON des balises ld+json."],
  mixed: ["error", "HTTPS", "Contenu mixte (ressources en http sur une page https)", "Chargez toutes les ressources en https."],
  redirect_chain: ["warning", "Exploration", "Chaînes de redirections (2 ou plus)", "Faites pointer les liens directement vers l'adresse finale."],
  no_desc: ["warning", "Balisage", "Description absente", "Ajoutez une meta description de 120 à 158 caractères."],
  long_title: ["warning", "Balisage", "Titre trop long (plus de 60 caractères)", "Raccourcissez le titre pour qu'il ne soit pas coupé dans Google."],
  short_title: ["notice", "Balisage", "Titre très court (moins de 20 caractères)", "Ajoutez les mots-clés importants au titre."],
  long_desc: ["warning", "Balisage", "Description trop longue (plus de 160 caractères)", "Ramenez la description à 158 caractères au plus."],
  low_words: ["warning", "Contenu", "Peu de texte (moins de 200 mots)", "Ajoutez du contenu utile : au moins 200 mots."],
  no_h1: ["warning", "Contenu", "Titre H1 absent", "Ajoutez un titre H1 qui décrit la page."],
  multi_h1: ["notice", "Contenu", "Plusieurs titres H1", "Gardez un seul H1 par page."],
  h1_eq_title: ["warning", "Contenu", "H1 identique à la balise title", "Formulez le H1 autrement que le titre pour couvrir plus de mots-clés."],
  slow: ["warning", "Performance", "Pages lentes (plus de 1,5 s)", "Allégez la page ou améliorez la mise en cache."],
  no_alt: ["warning", "Accessibilité", "Images sans attribut alt", "Décrivez chaque image avec un texte alternatif."],
  no_canonical: ["notice", "Balisage", "Pas de balise canonical", "Indiquez l'adresse officielle de la page."],
  no_lang: ["warning", "International", "Langue de la page non déclarée", "Ajoutez lang=\"fr\" (ou la bonne langue) à la balise html."],
  hreflang_no_default: ["notice", "International", "hreflang sans x-default", "Ajoutez une version x-default aux liens hreflang."],
  no_viewport: ["warning", "Mobile", "Pas de balise viewport (affichage mobile)", "Ajoutez <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">."],
  one_inbound: ["notice", "Liens internes", "Pages avec un seul lien interne entrant", "Ajoutez des liens vers ces pages depuis d'autres pages du site."],
  orphan: ["notice", "Liens internes", "Pages du plan du site sans aucun lien interne", "Reliez ces pages au reste du site."],
  deep: ["notice", "Liens internes", "Pages à plus de 3 clics de l'accueil", "Rapprochez les pages importantes de l'accueil."],
  nofollow_ext: ["notice", "Liens internes", "Pages avec des liens externes en nofollow", "Normal pour des liens non vérifiés ; à revoir pour les sources de confiance."],
  no_hsts: ["notice", "HTTPS", "Pas d'en-tête HSTS", "Ajoutez Strict-Transport-Security côté hébergeur."],
  blocked: ["notice", "Exploration", "Pages bloquées par robots.txt", "Vérifiez que ce blocage est voulu."],
  noindex: ["notice", "Exploration", "Pages en noindex", "Vérifiez que ces pages ne doivent pas apparaître dans Google."],
  noindex_sitemap: ["warning", "Exploration", "Pages en noindex présentes dans le plan du site", "Retirez-les du sitemap.xml."],
  no_og: ["notice", "Réseaux sociaux", "Pas de balises Open Graph (partage)", "Ajoutez og:title et og:image pour de beaux aperçus WhatsApp/Facebook."],
  low_semantic: ["notice", "IA et recherche", "Peu de balises HTML sémantiques", "Utilisez main, article, section, nav pour structurer la page."],
};

function computeIssues(pages, { inSitemap, complete = true }) {
  const found = Object.fromEntries(Object.keys(CHECKS).map((k) => [k, []]));
  const add = (k, url, detail) => found[k].push(detail === undefined ? { url } : { url, detail });
  const status = new Map(pages.map((p) => [p.url, p.status]));
  const html = pages.filter((p) => p.status === 200 && p.title !== undefined);
  const indexable = html.filter((p) => !p.noindex);
  const byTitle = new Map(), byDesc = new Map();
  for (const p of indexable) {
    if (p.title) byTitle.set(p.title, [...(byTitle.get(p.title) || []), p.url]);
    if (p.description) byDesc.set(p.description, [...(byDesc.get(p.description) || []), p.url]);
  }
  for (const p of pages) {
    if (p.blocked) { add("blocked", p.url); continue; }
    if (p.status === 0) add("fetch_failed", p.url, p.error);
    else if (p.status >= 400) add("http_error", p.url, `HTTP ${p.status}`);
    if (p.redirects?.length >= 2) add("redirect_chain", p.url, `${p.redirects.length} redirections`);
    if (p.ms > 1500 && p.status === 200) add("slow", p.url, `${(p.ms / 1000).toFixed(1)} s`);
    if (p.status === 200 && p.url.startsWith("https:") && !p.hsts && p.depth === 0) add("no_hsts", p.url);
  }
  for (const p of html) {
    // Seule une vraie erreur (4xx/5xx) rend un lien « cassé » ; une page injoignable est signalée une seule fois, à part
    const broken = p.internal.filter((l) => status.has(l) && status.get(l) >= 400);
    if (broken.length) add("broken_internal", p.url, broken.slice(0, 5).join(", "));
    if (p.jsonldErrors) add("jsonld_invalid", p.url, `${p.jsonldErrors} bloc(s)`);
    if (p.mixed) add("mixed", p.url, `${p.mixed} ressource(s)`);
    if (!p.viewport) add("no_viewport", p.url);
    if (!p.lang) add("no_lang", p.url);
    if (p.imagesNoAlt) add("no_alt", p.url, `${p.imagesNoAlt} image(s) sur ${p.images}`);
    if (p.hreflang.length && !p.hreflang.some((h) => h.lang === "x-default")) add("hreflang_no_default", p.url);
    if (p.noindex) { add("noindex", p.url); if (inSitemap.has(p.url)) add("noindex_sitemap", p.url); continue; }
    if (!p.title) add("no_title", p.url);
    else {
      if (p.title.length > 60) add("long_title", p.url, `${p.title.length} car. : ${p.title}`);
      if (p.title.length < 20) add("short_title", p.url, p.title);
      if (byTitle.get(p.title).length > 1) add("dup_title", p.url, p.title);
    }
    if (!p.description) add("no_desc", p.url);
    else {
      if (p.description.length > 160) add("long_desc", p.url, `${p.description.length} car.`);
      if (byDesc.get(p.description).length > 1) add("dup_desc", p.url, p.description.slice(0, 80));
    }
    if (p.words < 200) add("low_words", p.url, `${p.words} mots`);
    if (!p.h1.length) add("no_h1", p.url);
    if (p.h1.length > 1) add("multi_h1", p.url, `${p.h1.length} H1`);
    if (p.h1[0] && p.title && p.h1[0].toLowerCase() === p.title.toLowerCase()) add("h1_eq_title", p.url, p.title);
    if (!p.canonical) add("no_canonical", p.url);
    if (!p.ogTitle || !p.ogImage) add("no_og", p.url);
    if (p.semantic < 2) add("low_semantic", p.url);
    // Les liens entrants ne sont fiables que si tout le site a été exploré
    if (complete && p.depth !== 0 && p.inbound === 1) add("one_inbound", p.url);
    if (complete && p.depth !== 0 && p.inbound === 0 && p.inSitemap) add("orphan", p.url);
    if (p.depth > 3) add("deep", p.url, `${p.depth} clics`);
    if (p.nofollowExternal) add("nofollow_ext", p.url, `${p.nofollowExternal} lien(s)`);
  }
  return Object.entries(found).filter(([, v]) => v.length).map(([id, items]) => {
    const [severity, category, label, advice] = CHECKS[id];
    return { id, severity, category, label, advice, count: items.length, items };
  });
}

/** Score de santé (0-100) et notes par thème. */
export function scores(result) {
  const pages = result.pages.filter((p) => !p.blocked);
  const n = Math.max(1, pages.length);
  const byPage = new Map();
  for (const is of result.issues) for (const it of is.items) {
    if (is.severity === "notice") continue; // les remarques ne comptent pas comme des problèmes
    const cur = byPage.get(it.url) || { error: 0, warning: 0, notice: 0 };
    cur[is.severity]++;
    byPage.set(it.url, cur);
  }
  let penalty = 0;
  for (const v of byPage.values()) penalty += v.error ? 1 : v.warning ? 0.35 : 0;
  const health = Math.round(100 * Math.max(0, 1 - penalty / n));
  const themes = {};
  for (const cat of new Set(Object.values(CHECKS).map((c) => c[1]))) {
    const bad = new Set();
    for (const is of result.issues) if (is.category === cat && is.severity !== "notice") for (const it of is.items) bad.add(it.url);
    themes[cat] = Math.round(100 * (1 - bad.size / n));
  }
  const count = (s) => result.issues.filter((i) => i.severity === s).reduce((a, i) => a + i.count, 0);
  return { health, themes, errors: count("error"), warnings: count("warning"), notices: count("notice"), pagesWithIssues: byPage.size, crawled: pages.length };
}

/** Contrôle rapide d'une seule page (sans exploration). */
export async function checkPage(url) {
  const u = normalize(url.includes("://") ? url : `https://${url}`);
  const r = await fetchPage(u);
  const p = { url: u, status: r.status, ms: r.ms, error: r.error || null, redirects: [], hsts: !!r.headers["strict-transport-security"], depth: 0, inbound: 0, inSitemap: false, type: r.headers["content-type"] || "" };
  if (r.status === 200 && p.type.includes("html")) Object.assign(p, analyse(r, new URL(u).origin));
  const issues = computeIssues([p], { inSitemap: new Set() }).filter((i) => !["one_inbound", "orphan", "deep"].includes(i.id));
  return { page: p, issues, keywords: p.topTerms ? pageKeywords({ ...p, topTerms: terms(r.body ? (() => { const $ = cheerio.load(r.body.replace(/</g, " <")); $("script, style, noscript, template").remove(); return `${p.title} ${(p.h1 || []).join(" ")} ${($("main").length ? $("main") : $("body")).text()}`; })() : "", 25) }) : [] };
}
