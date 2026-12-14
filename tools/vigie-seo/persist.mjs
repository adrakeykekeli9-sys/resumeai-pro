// Vigie SEO – conservation des données quand le serveur n'a pas de disque permanent (Render gratuit).
//
// 1) Projets de départ (VIGIE_SEED_PROJECTS) : liste JSON [{id,name,url,maxPages}] recréée au démarrage
//    avec les mêmes identifiants, puis auditée si aucun audit n'existe. Aucun secret nécessaire.
// 2) Sauvegarde complète dans un dépôt GitHub PRIVÉ (facultatif) :
//    VIGIE_GITHUB_REPO  = "proprietaire/depot" (dépôt privé, vide au départ)
//    VIGIE_GITHUB_TOKEN = jeton « fine-grained » limité à ce dépôt, droit Contents : lecture et écriture
//    Au démarrage, le dossier data/ est restauré depuis le dépôt ; chaque écriture ou suppression y est recopiée.
import fs from "node:fs";
import path from "node:path";

const REPO = process.env.VIGIE_GITHUB_REPO || "";
const TOKEN = process.env.VIGIE_GITHUB_TOKEN || "";
const BRANCH = process.env.VIGIE_GITHUB_BRANCH || "main";
export const remoteEnabled = Boolean(REPO && TOKEN && /^[\w.-]+\/[\w.-]+$/.test(REPO));

const API = process.env.VIGIE_GITHUB_API || "https://api.github.com"; // remplaçable pour les tests
const api = (p, opt = {}) => fetch(`${API}/repos/${REPO}${p}`, {
  ...opt,
  headers: { authorization: `Bearer ${TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "vigie-seo", ...(opt.headers || {}) },
});
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");

let DATA = "";
const shas = new Map(); // chemin relatif -> sha du fichier dans le dépôt
let queue = Promise.resolve();
const pending = new Map(); // chemin relatif -> "put" | "del" (la dernière opération l'emporte)

// Restaure data/ depuis le dépôt (appelé une fois, avant de servir les requêtes)
export async function restore(dataDir) {
  DATA = dataDir;
  if (!remoteEnabled) return { restored: 0, remote: false };
  const r = await api(`/git/trees/${BRANCH}?recursive=1`);
  if (r.status === 404 || r.status === 409) return { restored: 0, remote: true }; // dépôt vide
  if (!r.ok) throw new Error(`GitHub ${r.status} en lisant ${REPO}`);
  const files = (await r.json()).tree.filter((t) => t.type === "blob" && t.path.endsWith(".json"));
  let n = 0;
  for (const f of files) {
    const b = await api(`/contents/${enc(f.path)}?ref=${BRANCH}`, { headers: { accept: "application/vnd.github.raw" } });
    if (!b.ok) { console.error("Restauration impossible :", f.path, b.status); continue; }
    const dest = path.join(DATA, f.path);
    if (!dest.startsWith(path.resolve(DATA) + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(await b.arrayBuffer()));
    shas.set(f.path, f.sha);
    n++;
  }
  return { restored: n, remote: true };
}

async function pushOne(rel, op) {
  const sha = shas.get(rel);
  if (op === "del") {
    if (!sha) return;
    const r = await api(`/contents/${enc(rel)}`, { method: "DELETE", body: JSON.stringify({ message: `Vigie : suppression ${rel}`, sha, branch: BRANCH }) });
    if (r.ok || r.status === 404) shas.delete(rel); else console.error("Sauvegarde (suppression) échouée :", rel, r.status);
    return;
  }
  const abs = path.join(DATA, rel);
  if (!fs.existsSync(abs)) return;
  const body = { message: `Vigie : ${rel}`, content: fs.readFileSync(abs).toString("base64"), branch: BRANCH, ...(sha ? { sha } : {}) };
  let r = await api(`/contents/${enc(rel)}`, { method: "PUT", body: JSON.stringify(body) });
  if (r.status === 409 || r.status === 422) { // sha inconnu ou périmé : on le relit puis on réessaie une fois
    const g = await api(`/contents/${enc(rel)}?ref=${BRANCH}`);
    if (g.ok) body.sha = (await g.json()).sha; else delete body.sha;
    r = await api(`/contents/${enc(rel)}`, { method: "PUT", body: JSON.stringify(body) });
  }
  if (r.ok) shas.set(rel, (await r.json()).content.sha);
  else console.error("Sauvegarde échouée :", rel, r.status);
}

function schedule(abs, op) {
  if (!remoteEnabled || !DATA) return;
  const rel = path.relative(DATA, abs).split(path.sep).join("/");
  if (rel.startsWith("..")) return;
  const first = !pending.has(rel);
  pending.set(rel, op);
  if (!first) return;
  queue = queue.then(async () => {
    const o = pending.get(rel); pending.delete(rel);
    try { await pushOne(rel, o); } catch (e) { console.error("Sauvegarde GitHub :", rel, e.message); }
  });
}

export const saved = (abs) => schedule(abs, "put");
export const removed = (abs) => schedule(abs, "del");
// Suppression d'un dossier entier (projet supprimé)
export function removedDir(absDir) {
  if (!remoteEnabled || !DATA) return;
  const rel = path.relative(DATA, absDir).split(path.sep).join("/") + "/";
  for (const k of shas.keys()) if (k.startsWith(rel)) schedule(path.join(DATA, k), "del");
}

// Projets de départ, recréés à l'identique s'ils manquent
export function seedProjects() {
  try {
    const list = JSON.parse(process.env.VIGIE_SEED_PROJECTS || "[]");
    return Array.isArray(list) ? list.filter((p) => p && /^[a-z0-9-]{3,40}$/i.test(p.id) && /^https?:\/\//.test(p.url)) : [];
  } catch { console.error("VIGIE_SEED_PROJECTS n'est pas un JSON valide"); return []; }
}
