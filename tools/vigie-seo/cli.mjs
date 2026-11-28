// Audit en ligne de commande : node cli.mjs https://monsite.org [nombre_de_pages] [--json]
import { audit, scores } from "./crawler.mjs";

const [start, max = "100"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!start) { console.log("Usage : node cli.mjs https://monsite.org [pages] [--json]"); process.exit(1); }
const r = await audit({ start, maxPages: Number(max), onProgress: (x) => process.stderr.write(`\r${x.crawled}/${x.max} pages`) });
r.scores = scores(r);
process.stderr.write("\n");
if (process.argv.includes("--json")) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
const s = r.scores;
console.log(`\n${r.origin} – ${s.crawled} pages – santé ${s.health} % – ${s.errors} erreurs, ${s.warnings} avertissements, ${s.notices} remarques`);
for (const i of r.issues.sort((a, b) => ["error", "warning", "notice"].indexOf(a.severity) - ["error", "warning", "notice"].indexOf(b.severity))) {
  console.log(`\n[${i.severity}] ${i.label} (${i.count})`);
  for (const it of i.items.slice(0, 5)) console.log(`   ${it.url}${it.detail ? " – " + it.detail : ""}`);
}
