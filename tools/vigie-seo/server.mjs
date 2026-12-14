// Vigie SEO – serveur web personnel (aucune donnée envoyée à un tiers).
// Lancer : npm install && npm start  →  http://localhost:8787
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dns from "node:dns/promises";
import net from "node:net";
import { audit, scores, checkPage, CHECKS } from "./crawler.mjs";
import { suggestions, competitor } from "./insights.mjs";
import { restore, saved, removed, removedDir, seedProjects, remoteEnabled } from "./persist.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.VIGIE_DATA || path.join(HERE, "data");
const PORT = Number(process.env.PORT || 8787);
const PASSWORD = process.env.VIGIE_PASSWORD || ""; // conseillé si l'outil est en ligne
fs.mkdirSync(path.join(DATA, "audits"), { recursive: true });

const projectsFile = path.join(DATA, "projects.json");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJSON = (f, v) => { fs.writeFileSync(f, JSON.stringify(v, null, 1)); saved(f); };
const unlink = (f) => { fs.unlinkSync(f); removed(f); };
const projects = () => readJSON(projectsFile, []);
const auditDir = (id) => path.join(DATA, "audits", id);
const listAudits = (id) => (fs.existsSync(auditDir(id)) ? fs.readdirSync(auditDir(id)).filter((f) => f.endsWith(".json")).sort().reverse() : []);
const running = new Map(); // projectId -> progression


// Refuse les adresses internes ou privées (l'outil est accessible sans mot de passe)
async function publicUrl(raw) {
  let u;
  try { u = new URL(String(raw || "").includes("://") ? raw : `https://${raw}`); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|.*\.local|.*\.internal)$/i.test(u.hostname)) return null;
  const priv = (ip) => net.isIPv4(ip) ? /^(0|10|127|169\.254|172\.(1[6-9]|2\d|3[01])|192\.168|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(ip + ".") : /^(::1?$|fc|fd|fe80)/i.test(ip);
  if (process.env.VIGIE_SKIP_DNS_CHECK === "1" && !net.isIP(u.hostname)) return u; // tests derrière un proxy sans DNS
  try {
    const addrs = net.isIP(u.hostname) ? [u.hostname] : (await dns.lookup(u.hostname, { all: true })).map((a) => a.address);
    if (!addrs.length || addrs.some(priv)) return null;
  } catch { return null; }
  return u;
}

const compDir = (id) => path.join(DATA, "competitors", id);
const compRunning = new Map(); // "projet:url" -> progression
function listCompetitors(id) {
  if (!fs.existsSync(compDir(id))) return [];
  return fs.readdirSync(compDir(id)).filter((f) => f.endsWith(".json")).map((f) => {
    const c = readJSON(path.join(compDir(id), f), {});
    return { id: f.replace(/\.json$/, ""), url: c.url, date: c.date, pages: c.stats?.pages, words: c.stats?.words, gap: c.gap?.length || 0 };
  }).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
async function runCompetitor(p, u) {
  const key = `${p.id}:${u.origin}`;
  if (compRunning.has(key)) return;
  compRunning.set(key, { url: u.origin, crawled: 0 });
  try {
    const files = listAudits(p.id);
    const own = files[0] ? readJSON(path.join(auditDir(p.id), files[0]), null) : null;
    const rep = await competitor(u.origin + "/", own, 60, (x) => compRunning.set(key, { url: u.origin, crawled: x.crawled }));
    fs.mkdirSync(compDir(p.id), { recursive: true });
    writeJSON(path.join(compDir(p.id), `${u.hostname.replace(/[^a-z0-9.-]/gi, "")}.json`), rep);
  } catch (e) { console.error("Concurrent échoué", u.href, e); }
  finally { compRunning.delete(key); }
}

function summary(p) {
  const files = listAudits(p.id);
  const last = files[0] ? readJSON(path.join(auditDir(p.id), files[0]), null) : null;
  const prev = files[1] ? readJSON(path.join(auditDir(p.id), files[1]), null) : null;
  return { ...p, audits: files.length, last: last && { date: last.date, ...last.scores }, prev: prev && { date: prev.date, ...prev.scores }, running: running.get(p.id) || null };
}

async function runAudit(p) {
  if (running.has(p.id)) return;
  running.set(p.id, { crawled: 0, max: p.maxPages, started: Date.now() });
  try {
    const r = await audit({ start: p.url, maxPages: p.maxPages, concurrency: 4, onProgress: (x) => running.set(p.id, { ...x, started: running.get(p.id).started }) });
    r.scores = scores(r);
    fs.mkdirSync(auditDir(p.id), { recursive: true });
    writeJSON(path.join(auditDir(p.id), `${r.date.replace(/[:.]/g, "-")}.json`), r);
    // On garde les 20 derniers audits
    for (const f of listAudits(p.id).slice(20)) unlink(path.join(auditDir(p.id), f));
  } catch (e) {
    console.error("Audit échoué", p.url, e);
  } finally {
    running.delete(p.id);
  }
}

function send(res, code, body, type = "application/json; charset=utf-8") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
const readBody = (req) => new Promise((ok) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 1e5) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch { ok({}); } }); });

function authorized(req) {
  if (!PASSWORD) return true;
  const h = req.headers.authorization || "";
  const pass = Buffer.from(h.replace(/^Basic /, ""), "base64").toString().split(":").slice(1).join(":");
  const a = Buffer.from(pass), b = Buffer.from(PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer(async (req, res) => {
  if (!authorized(req)) { res.writeHead(401, { "www-authenticate": 'Basic realm="Vigie SEO"' }); return res.end("Mot de passe requis"); }
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.split("/").filter(Boolean);
  try {
    if (url.pathname === "/robots.txt") return send(res, 200, "User-agent: *\nDisallow: /\n", "text/plain; charset=utf-8");
    if (url.pathname === "/healthz") return send(res, 200, { ok: true });
    if (parts[0] !== "api") {
      const file = path.join(HERE, "public", "index.html");
      return send(res, 200, fs.readFileSync(file), "text/html; charset=utf-8");
    }
    // API
    if (req.method === "GET" && parts[1] === "projects" && !parts[2]) return send(res, 200, projects().map(summary));
    if (req.method === "POST" && parts[1] === "projects" && !parts[2]) {
      const b = await readBody(req);
      const u = await publicUrl(b.url);
      if (!u) return send(res, 400, { error: "Adresse invalide ou non publique" });
      const p = { id: crypto.randomUUID().slice(0, 8), name: String(b.name || u.hostname).slice(0, 80), url: u.origin + "/", maxPages: Math.min(2000, Math.max(10, Number(b.maxPages) || 200)), created: new Date().toISOString() };
      writeJSON(projectsFile, [...projects(), p]);
      runAudit(p);
      return send(res, 201, summary(p));
    }
    const p = parts[2] && projects().find((x) => x.id === parts[2]);
    if (parts[1] === "projects" && parts[2] && !p) return send(res, 404, { error: "Projet introuvable" });
    if (p && req.method === "DELETE" && !parts[3]) {
      writeJSON(projectsFile, projects().filter((x) => x.id !== p.id));
      removedDir(auditDir(p.id)); removedDir(compDir(p.id));
      fs.rmSync(auditDir(p.id), { recursive: true, force: true });
      fs.rmSync(compDir(p.id), { recursive: true, force: true });
      return send(res, 200, { ok: true });
    }
    if (p && req.method === "PATCH" && !parts[3]) {
      const b = await readBody(req);
      const all = projects().map((x) => x.id === p.id ? { ...x, name: b.name ? String(b.name).slice(0, 80) : x.name, maxPages: b.maxPages ? Math.min(2000, Math.max(10, Number(b.maxPages))) : x.maxPages } : x);
      writeJSON(projectsFile, all);
      return send(res, 200, summary(all.find((x) => x.id === p.id)));
    }
    if (p && parts[3] === "run" && req.method === "POST") { runAudit(p); return send(res, 202, summary(p)); }
    if (p && parts[3] === "status") return send(res, 200, summary(p));
    if (p && parts[3] === "audits" && !parts[4]) return send(res, 200, listAudits(p.id).map((f) => { const a = readJSON(path.join(auditDir(p.id), f), {}); return { file: f, date: a.date, ...a.scores }; }));
    if (p && parts[3] === "audits" && parts[4]) {
      const files = listAudits(p.id);
      const f = parts[4] === "latest" ? files[0] : files.find((x) => x === parts[4]);
      if (!f) return send(res, 404, { error: "Aucun audit" });
      const a = readJSON(path.join(auditDir(p.id), f), null);
      const prev = files[files.indexOf(f) + 1] ? readJSON(path.join(auditDir(p.id), files[files.indexOf(f) + 1]), null) : null;
      if (prev) a.previous = { date: prev.date, scores: prev.scores, counts: Object.fromEntries(prev.issues.map((i) => [i.id, i.count])) };
      if (url.searchParams.get("format") === "csv") {
        const rows = [["gravité", "catégorie", "problème", "adresse", "détail"]];
        for (const i of a.issues) for (const it of i.items) rows.push([i.severity, i.category, i.label, it.url, it.detail || ""]);
        return send(res, 200, "﻿" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n"), "text/csv; charset=utf-8");
      }
      return send(res, 200, a);
    }
    if (parts[1] === "check" && req.method === "POST") {
      const b = await readBody(req);
      const u = await publicUrl(b.url);
      if (!u) return send(res, 400, { error: "Adresse invalide ou non publique" });
      return send(res, 200, await checkPage(u.href));
    }
    if (parts[1] === "suggest" && req.method === "POST") {
      const b = await readBody(req);
      const q = String(b.q || "").trim().slice(0, 80);
      if (!q) return send(res, 400, { error: "Mot-clé manquant" });
      return send(res, 200, await suggestions(q, { lang: /^[a-z]{2}$/.test(b.lang) ? b.lang : "fr", country: /^[a-z]{2}$/.test(b.country) ? b.country : "tg" }));
    }
    if (p && parts[3] === "competitors" && !parts[4] && req.method === "GET")
      return send(res, 200, { list: listCompetitors(p.id), running: [...compRunning.entries()].filter(([k]) => k.startsWith(p.id + ":")).map(([, v]) => v) });
    if (p && parts[3] === "competitors" && !parts[4] && req.method === "POST") {
      const b = await readBody(req);
      const u = await publicUrl(b.url);
      if (!u) return send(res, 400, { error: "Adresse invalide ou non publique" });
      runCompetitor(p, u);
      return send(res, 202, { ok: true });
    }
    if (p && parts[3] === "competitors" && parts[4]) {
      const f = path.join(compDir(p.id), `${parts[4].replace(/[^a-z0-9.-]/gi, "")}.json`);
      if (!fs.existsSync(f)) return send(res, 404, { error: "Analyse introuvable" });
      if (req.method === "DELETE") { unlink(f); return send(res, 200, { ok: true }); }
      return send(res, 200, readJSON(f, {}));
    }
    if (parts[1] === "checks") return send(res, 200, CHECKS);
    return send(res, 404, { error: "Introuvable" });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: String(e.message || e) });
  }
});

// Audit automatique chaque semaine (si le serveur reste allumé)
setInterval(() => {
  for (const p of projects()) {
    const last = listAudits(p.id)[0];
    const age = last ? Date.now() - Date.parse(readJSON(path.join(auditDir(p.id), last), {}).date || 0) : Infinity;
    if (age > 7 * 864e5) runAudit(p);
  }
}, 36e5);

// Démarrage : restauration des données sauvegardées, projets de départ, puis ouverture du serveur
(async () => {
  try { const r = await restore(DATA); if (r.remote) console.log(`Vigie SEO : ${r.restored} fichier(s) restauré(s) depuis GitHub`); }
  catch (e) { console.error("Restauration GitHub impossible :", e.message); }
  const have = projects();
  const missing = seedProjects().filter((s) => !have.some((x) => x.id === s.id))
    .map((s) => ({ id: s.id, name: String(s.name || new URL(s.url).hostname).slice(0, 80), url: new URL(s.url).origin + "/", maxPages: Math.min(2000, Math.max(10, Number(s.maxPages) || 200)), created: new Date().toISOString() }));
  if (missing.length) { writeJSON(projectsFile, [...have, ...missing]); console.log(`Vigie SEO : ${missing.length} projet(s) de départ recréé(s)`); }
  server.listen(PORT, () => console.log(`Vigie SEO : http://localhost:${PORT}${PASSWORD ? " (mot de passe actif)" : ""}${remoteEnabled ? " (sauvegarde GitHub active)" : ""}`));
  // Projet sans aucun audit (serveur neuf ou redémarré) : on l'audite tout de suite, un à la fois
  for (const p of projects()) if (!listAudits(p.id).length) await runAudit(p);
})();
