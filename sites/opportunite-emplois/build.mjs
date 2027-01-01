// Générateur du site Opportunité d'Emplois : lit data/offres.json et articles/*.html, écrit le site dans dist/.
// Aucune dépendance : `node build.mjs`.
import fs from "node:fs";
import path from "node:path";

const SITE = (process.env.SITE_URL || "https://opportunite-emplois.onrender.com").replace(/\/$/, "");
// Clé publique IndexNow (Bing, Yandex… ; Bing alimente la recherche de ChatGPT et Copilot). Elle n'est pas secrète.
const INDEXNOW_KEY = "8d0b67d7ae314909a0223224053424d1";
// Code de vérification Bing Webmaster Tools (balise META « msvalidate.01 »). NE PAS SUPPRIMER : sans lui, Bing perd la vérification du site.
const BING_VERIFY = "8F13515009356F42FB1F821FA0E54B49";
// Statistiques de visites GoatCounter (gratuit, sans cookie, sans données personnelles) : compte https://opportunite-emplois.goatcounter.com
const GOATCOUNTER = "opportunite-emplois";
const ADSENSE = (process.env.ADSENSE_CLIENT || "ca-pub-9452279158712237").trim(); // ex : ca-pub-1234567890123456
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "contact@opportunite-emplois.org";
const CONTACT_WHATSAPP = process.env.CONTACT_WHATSAPP || "";
const RESUMEAI_URL = process.env.RESUMEAI_URL || "https://resumeai-pro-bqsb.onrender.com";
const NAME = "Opportunité d'Emplois";
// Groupe LinkedIn (la page entreprise est restreinte depuis le 18/12/2026, LinkedIn a conseillé un groupe)
const LINKEDIN = "https://www.linkedin.com/groups/40981764/";
// Page Facebook : l'ancienne adresse facebook.com/opportuniteemplois/ est introuvable ; à remettre quand la vraie adresse sera connue
const FACEBOOK = "";
const OUT = "dist";

const data = JSON.parse(fs.readFileSync("data/offres.json", "utf8"));
const PROG = fs.existsSync("data/programmes.json") ? JSON.parse(fs.readFileSync("data/programmes.json", "utf8")).destinations : [];
// Rubrique « Emplois avec visa » : offres collectées par scripts/visa_jobs.py (Himalayas, Jobicy, Adzuna…).
const VISA = fs.existsSync("data/visa.json") ? JSON.parse(fs.readFileSync("data/visa.json", "utf8")) : { maj: null, offres: [] };
const VISA_OPEN = (VISA.offres || []).filter((o) => !o.expire || o.expire >= new Date().toISOString().slice(0, 10));
let LANG = "fr";
const t = (fr, en) => (LANG === "en" ? en : fr);
const EN = fs.existsSync("data/offres_en.json") ? JSON.parse(fs.readFileSync("data/offres_en.json", "utf8")) : {};
const COUNTRY_EN = { "RD Congo": "DR Congo", "Sénégal": "Senegal", "Tchad": "Chad", "Cameroun": "Cameroon", "Bénin": "Benin", "Mauritanie": "Mauritania", "République centrafricaine": "Central African Republic", "Guinée": "Guinea", "Allemagne": "Germany", "Belgique": "Belgium", "Royaume-Uni": "United Kingdom", "Afrique du Sud": "South Africa", "Éthiopie": "Ethiopia", "Maroc": "Morocco", "Tunisie": "Tunisia", "Haïti": "Haiti", "Liban": "Lebanon", "Afrique de l'Ouest": "West Africa", "Gambie": "The Gambia", "Égypte": "Egypt", "Ouganda": "Uganda", "Algérie": "Algeria", "Kenya": "Kenya", "Somalie": "Somalia", "Soudan du Sud": "South Sudan", "États-Unis": "United States", "Suisse": "Switzerland", "Pays-Bas": "Netherlands", "Chine": "China", "Taïwan": "Taiwan", "International": "International" };
const cname = (c) => (LANG === "en" ? COUNTRY_EN[c] || c : c);
// Champ d'une offre dans la langue courante (data/offres_en.json pour l'anglais, sinon le français).
const F = (o, k) => {
  if (LANG === "en") {
    const e = EN[o.id] || {};
    if (e[k]) return e[k];
    if (k === "pays") { const c = countryOf(o); return o.pays.replace(c, cname(c)); }
  }
  return o[k];
};
const hasEN = (o) => !!(EN[o.id] && EN[o.id].titre);
const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const TYPES_FR = { bourse: "Bourse d'études", emploi: "Emploi", stage: "Stage", formation: "Formation" };
const TYPES_PL_FR = { bourse: "Bourses d'études", emploi: "Emplois", stage: "Stages", formation: "Formations" };
const TYPES_EN = { bourse: "Scholarship", emploi: "Job", stage: "Internship", formation: "Training" };
const TYPES_PL_EN = { bourse: "Scholarships", emploi: "Jobs", stage: "Internships", formation: "Training" };
const TYPES = new Proxy({}, { get: (_, k) => (LANG === "en" ? TYPES_EN : TYPES_FR)[k] });
const TYPES_PL = new Proxy({}, { get: (_, k) => (LANG === "en" ? TYPES_PL_EN : TYPES_PL_FR)[k] });
const ALL_TYPES = ["bourse", "emploi", "stage", "formation"];
const isOng = (o) => o.secteur === "ong";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const d = (iso) => (iso ? new Date(iso + "T00:00:00Z") : null);
const fmt = (iso) => { const x = d(iso); if (!x) return t("non précisée", "not specified"); return LANG === "en" ? `${MONTHS[x.getUTCMonth()]} ${x.getUTCDate()}, ${x.getUTCFullYear()}` : `${x.getUTCDate()} ${MOIS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const daysLeft = (o) => { const x = d(o.dateLimite); return x ? Math.round((x - today) / 864e5) : null; };
const isOpen = (o) => { const n = daysLeft(o); return n === null || n >= 0; };
const MOIS_MAJ = () => { const x = d(data.maj); return `${(LANG === "en" ? MONTHS : MOIS)[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const countryOf = (o) => String(o.pays || "").split(" (")[0].split(",")[0].split(" /")[0].trim();
const NATIONAL_ONLY = /(poste national|\bNO-\d|\(NO|nationa(l|ux)\b|ressortissant|recrutement local|locaux|\blocal\b|local uniquement|nationalité|contrat (local|national)|réservé|\bG-\d|chauffeur|conducteur|mobilisateur|journalier|habitants)/i;
// Postes d'appui généralement recrutés sur place : exclus de la page International sauf "international": true.
const LOCAL_ROLE = /\b(assistant|stagiaire|agent|superviseur|associate|comptable junior|gestionnaire de bureau)/i;
// "international": true/false dans offres.json force le classement ; sinon on déduit du texte.
const isInternational = (o) => countryOf(o) !== "Togo" && (typeof o.international === "boolean" ? o.international : o.type === "bourse" || (!NATIONAL_ONLY.test([o.titre, o.niveau, o.financement, o.description].join(" ")) && !LOCAL_ROLE.test(o.titre)));
const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function badge(o) {
  const n = daysLeft(o);
  if (n === null) return `<span class="left open">${t("Ouvert", "Open")}</span>`;
  if (n < 0) return `<span class="left past">${t("Clôturée", "Closed")}</span>`;
  if (n === 0) return `<span class="left soon">${t("Dernier jour", "Last day")}</span>`;
  if (n <= 7) return `<span class="left soon">${t("J-", "D-")}${n}</span>`;
  return `<span class="left">${t("J-", "D-")}${n}</span>`;
}

const CSS = `
:root{--bg:#F3F6F4;--surface:#fff;--fg:#13211D;--muted:#56655F;--line:#DCE4E0;--brand:#0A6B4F;--brand-ink:#fff;--gold:#A86F00;--gold-soft:#FFF3D6;--bourse:#1D5FA8;--bourse-soft:#E5EFFB;--emploi:#0A6B4F;--emploi-soft:#E2F3EC;--stage:#8A3FA0;--stage-soft:#F3E8F7;--urgent:#B42318;--urgent-soft:#FDE8E6;--hero:#0B2A24;--hero-fg:#EAF5F0;--display:"Bricolage Grotesque",system-ui,sans-serif;--body:"Source Sans 3",system-ui,sans-serif;--mono:ui-monospace,Menlo,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#0E1714;--surface:#15211D;--fg:#E6EFEB;--muted:#9DB0A8;--line:#26352F;--brand:#3FC495;--brand-ink:#06231A;--gold:#F2B734;--gold-soft:#3A2E10;--bourse:#7DB3F0;--bourse-soft:#16283D;--emploi:#5FD3A6;--emploi-soft:#123327;--stage:#D59BE6;--stage-soft:#2E1C35;--urgent:#FF8A7A;--urgent-soft:#3A1714;--hero:#08201B;color-scheme:dark}}
[hidden]{display:none!important}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--bg);color:var(--fg);font-family:var(--body);font-size:16px;line-height:1.6}
a{color:var(--brand)}img{max-width:100%}
.wrap{max-width:1160px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
header.site{background:var(--hero);color:var(--hero-fg)}header.site .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-block:14px}
.logo{display:flex;align-items:center;gap:10px;font-family:var(--display);font-weight:800;font-size:1.2rem;color:var(--hero-fg);text-decoration:none}
nav.top{display:flex;gap:16px;flex-wrap:wrap;font-weight:600;font-size:.95rem}nav.top a{color:var(--hero-fg);text-decoration:none;opacity:.9}nav.top a:hover{opacity:1;text-decoration:underline}
.hero{background:var(--hero);color:var(--hero-fg)}.hero .wrap{padding-block:18px 34px;display:grid;gap:14px}
h1{font-family:var(--display);font-weight:800;font-size:clamp(1.8rem,5vw,2.9rem);line-height:1.08;margin:0;letter-spacing:-.02em;text-wrap:balance}h1 em{font-style:normal;color:#F2B734}
.lede{margin:0;max-width:62ch;opacity:.9;font-size:1.05rem}
.stats{display:flex;gap:22px;flex-wrap:wrap;font-size:.85rem}.stats b{display:block;font-family:var(--display);font-size:1.35rem;color:#fff}
.tools{position:sticky;top:0;z-index:5;background:var(--surface);border-bottom:1px solid var(--line)}.tools .wrap{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding-block:10px}
.tab{border:1px solid var(--line);background:transparent;color:var(--fg);font:600 .92rem var(--body);padding:7px 14px;border-radius:999px;cursor:pointer}.tab[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
input[type=search]{flex:1 1 220px;min-width:0;font:inherit;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--fg)}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;padding-block:26px 50px}@media(max-width:880px){.layout{grid-template-columns:minmax(0,1fr)}}
.list{display:grid;gap:12px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 18px;display:grid;gap:8px}
.chips{display:flex;gap:8px;flex-wrap:wrap}.chip{font:700 .72rem var(--body);text-transform:uppercase;letter-spacing:.06em;padding:3px 9px;border-radius:999px}
.chip.bourse{background:var(--bourse-soft);color:var(--bourse)}.chip.emploi{background:var(--emploi-soft);color:var(--emploi)}.chip.stage{background:var(--stage-soft);color:var(--stage)}.chip.formation{background:var(--gold-soft);color:var(--gold)}.chip.ong{background:var(--urgent-soft);color:var(--urgent)}.chip.new{background:var(--gold-soft);color:var(--gold)}.chip.full{border:1px solid var(--line);color:var(--muted)}
.card h2,.card h3{font-family:var(--display);font-weight:700;font-size:1.13rem;line-height:1.25;margin:0}.card h2 a,.card h3 a{color:var(--fg);text-decoration:none}.card h2 a:hover,.card h3 a:hover{text-decoration:underline}
.meta{display:flex;flex-wrap:wrap;gap:2px 16px;font-size:.9rem;color:var(--muted)}.meta b{color:var(--fg);font-weight:600}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-top:1px dashed var(--line);padding-top:10px;font-size:.9rem}
.left{white-space:nowrap;font:700 .8rem var(--mono);padding:3px 8px;border-radius:6px;background:var(--emploi-soft);color:var(--emploi);margin-left:6px}.left.soon{background:var(--urgent-soft);color:var(--urgent)}.left.past{background:var(--line);color:var(--muted)}.left.open{background:var(--gold-soft);color:var(--gold)}
.btn{display:inline-flex;align-items:center;gap:6px;font:700 .92rem var(--body);padding:9px 16px;border-radius:10px;text-decoration:none;border:1px solid transparent;cursor:pointer}.btn.primary{background:var(--brand);color:var(--brand-ink)}.btn.ghost{border-color:var(--line);color:var(--fg);background:transparent}
aside{display:grid;gap:16px;align-content:start}.panel{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 18px}.panel h2{font-family:var(--display);font-size:1rem;margin:0 0 10px}
.panel ul,.panel ol{margin:0;padding-left:18px;display:grid;gap:6px;font-size:.93rem}.warn{background:var(--urgent-soft);border-color:transparent}.warn h2{color:var(--urgent)}
.cta{background:var(--hero);color:var(--hero-fg);border:0}.cta h2{color:#fff}.cta a.btn{background:#F2B734;color:#1b1200}
article.page{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px clamp(16px,4vw,34px);max-width:780px}
article.page h1{color:var(--fg);font-size:clamp(1.6rem,4vw,2.3rem)}article.page h2{font-family:var(--display);font-size:1.25rem;margin:1.6em 0 .4em}article.page p,article.page li{max-width:68ch}
article.page blockquote{margin:1.2em 0;padding:14px 18px;border-left:4px solid var(--brand,#0a7);background:var(--bg,#f6f8f7);border-radius:8px}
dl.facts{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:18px 0;padding:14px 16px;background:var(--bg);border-radius:10px}dl.facts dt{color:var(--muted)}dl.facts dd{margin:0;font-weight:600}@media(max-width:520px){dl.facts{grid-template-columns:1fr}dl.facts dd{margin-bottom:6px}}
.crumbs{font-size:.88rem;color:var(--muted);margin-bottom:10px}.crumbs a{color:var(--muted)}
.notice{background:var(--gold-soft);border-radius:10px;padding:10px 14px;font-size:.93rem}
.share{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
.empty{padding:24px;text-align:center;color:var(--muted);background:var(--surface);border:1px dashed var(--line);border-radius:14px}
.ad{margin:8px 0;min-height:0}
footer.site{border-top:1px solid var(--line);background:var(--surface);color:var(--muted);font-size:.9rem}footer.site .wrap{padding-block:24px;display:grid;gap:10px}footer.site nav{display:flex;gap:16px;flex-wrap:wrap}footer.site a{color:var(--muted)}
pre.wa{white-space:pre-wrap;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:14px;font:15px/1.5 var(--body);max-height:60vh;overflow:auto}
:focus-visible{outline:3px solid #F2B734;outline-offset:2px}
.lang{display:inline-flex;border:1px solid rgba(255,255,255,.5);border-radius:999px;overflow:hidden;font-weight:700;font-size:.85rem}.lang a,.lang span{padding:3px 10px;color:var(--hero-fg);text-decoration:none}.lang span{background:#F2B734;color:#1b1200}
.pays{background:var(--surface);border-bottom:1px solid var(--line)}.pays .wrap{padding-block:14px}
.pays h2{font:800 1rem var(--display);margin:0 0 10px;color:var(--fg)}
.pays ul{list-style:none;margin:0;padding:0;display:flex;gap:8px;flex-wrap:wrap}
ul.recruteurs{list-style:none;padding:0;columns:2 260px;gap:18px}ul.recruteurs li{padding:6px 0;border-bottom:1px solid #e6e1d6;break-inside:avoid}ul.recruteurs b{float:right;color:#1d5a46}
.pays a{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;font:700 .95rem var(--body);text-decoration:none;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15);transition:transform .1s}
.pays a:hover{transform:translateY(-1px);text-decoration:underline}
.pays a b{background:rgba(255,255,255,.25);border-radius:999px;padding:0 8px;font-size:.82rem}
.pays a[aria-current=page]{outline:3px solid var(--fg);outline-offset:2px}
.pays .c0{background:#C2410C}.pays .c1{background:#0F766E}.pays .c2{background:#1D4ED8}.pays .c3{background:#7E22CE}.pays .c4{background:#B91C1C}.pays .c5{background:#15803D}.pays .c6{background:#A16207}.pays .c7{background:#0369A1}.pays .c8{background:#BE185D}.pays .c9{background:#4D7C0F}
.pays .intl{background:#F2B734;color:#1b1200}
.pays h2.second{margin-top:14px}.pays .abroad{background:#fff;color:#13211D;border:2px solid #13211D}
nav.top a.cv-link{background:#F2B734;color:#1b1200;padding:2px 10px;border-radius:999px;opacity:1}
.prog{background:var(--surface);border:1px solid var(--line);border-left:5px solid #F2B734;border-radius:14px;padding:16px 18px;margin:14px 0}.prog h3{font-family:var(--display);margin:0 0 4px;font-size:1.15rem}.prog p.pub{margin:0 0 8px;color:var(--muted)}
.visa-alert{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:start;background:var(--urgent-soft);border:2px solid var(--urgent);border-radius:14px;padding:16px 18px;margin:0 0 18px}.visa-alert .ico{font-size:2rem;line-height:1}.visa-alert h2{margin:0 0 6px;color:var(--urgent);font-family:var(--display);font-size:1.15rem}.visa-alert ul{margin:6px 0 0;padding-left:18px}
.vcard .src{font-size:.82rem;color:var(--muted)}.vcard .src a{color:var(--muted)}.vcard .fcfa{display:inline-block;background:var(--gold-soft);color:var(--gold);font-weight:700;border-radius:8px;padding:2px 8px;margin-left:4px}
.adz{display:inline-flex;align-items:center;justify-content:center;min-width:116px;min-height:23px;padding:2px 8px;border-radius:4px;background:#e8f3ff;color:#0a4b8f;font:800 .9rem var(--body);text-decoration:none}
.guide-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin:14px 0}.guide-grid a{display:block;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 16px;text-decoration:none;color:var(--fg)}.guide-grid a:hover{border-color:var(--brand)}.guide-grid b{font-family:var(--display);display:block;margin:4px 0}.guide-grid span{color:var(--muted);font-size:.92rem}
.dest-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin:16px 0}.dest-grid a{display:block;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px;text-decoration:none;color:var(--fg)}.dest-grid a:hover{border-color:var(--brand)}.dest-grid .flag{font-size:2rem;display:block}.dest-grid b{font-family:var(--display);font-size:1.1rem}
.cv-hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:18px 0}.cv-box{border-radius:14px;padding:18px 20px}.cv-box.cand{background:var(--emploi-soft)}.cv-box.rh{background:var(--bourse-soft)}.cv-box h2{margin-top:0}
.promo{display:grid;grid-template-columns:1.15fr 1fr;gap:0;border-radius:18px;overflow:hidden;margin:22px 0;background:radial-gradient(120% 140% at 0% 0%,#1d5a46 0%,#0B2A24 60%);color:#fff;box-shadow:0 10px 30px rgba(11,42,36,.25)}
.promo .pc{padding:22px 24px}.promo .tag{display:inline-block;border:1px solid rgba(242,183,52,.6);color:#F2B734;border-radius:999px;padding:3px 12px;font-size:.8rem;font-weight:700;margin-bottom:10px}
.promo h2{font-family:var(--display);font-size:1.55rem;line-height:1.2;margin:0 0 8px;color:#fff}.promo h2 em{font-style:normal;color:#F2B734}.promo p{margin:0 0 12px;color:#dfeee8}
.promo ul{margin:0 0 14px;padding:0;list-style:none}.promo li{margin:4px 0;padding-left:22px;position:relative;color:#eaf5f0}.promo li:before{content:"✓";position:absolute;left:0;color:#F2B734;font-weight:800}
.promo .acts{display:flex;gap:8px;flex-wrap:wrap}.promo .btn{background:#F2B734;color:#1b1200;border:0}.promo .btn.ghost{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5)}
.promo .art{position:relative;min-height:230px;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,0))}
.doc{position:absolute;background:#fff;border-radius:6px;box-shadow:0 12px 26px rgba(0,0,0,.35);padding:12px 12px 10px;color:#0B2A24;font-size:.62rem;font-weight:800;letter-spacing:.02em}
.doc i{display:block;height:5px;border-radius:3px;background:#d9e4df;margin:5px 0}.doc i.s{width:60%}.doc i.m{width:80%}.doc i.g{background:#F2B734;width:45%}
.doc.cv{width:42%;height:72%;left:14%;top:12%;transform:rotate(-6deg)}.doc.cv .ph{width:22px;height:22px;border-radius:50%;background:#b8d3c8;float:left;margin:0 8px 4px 0}
.doc.lm{width:42%;height:66%;left:44%;top:20%;transform:rotate(5deg)}
.rank{position:absolute;right:6%;bottom:9%;background:#fff;color:#0B2A24;border-radius:10px;padding:8px 10px;font-size:.7rem;font-weight:700;box-shadow:0 10px 22px rgba(0,0,0,.35);min-width:46%}
.rank div{display:flex;justify-content:space-between;gap:8px;margin:3px 0}.rank b{color:#1d7a55}
.promo.rhp{background:radial-gradient(120% 140% at 100% 0%,#5a3d0b 0%,#1f1606 65%)}
@media (max-width:720px){.promo{grid-template-columns:1fr}.promo .art{min-height:190px;order:-1}}
.cvband{background:linear-gradient(90deg,#F2B734,#FFD873);color:#1b1200}.cvband .wrap{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding-block:12px;font-weight:700}.cvband a{background:#0B2A24;color:#fff;padding:8px 14px;border-radius:10px;text-decoration:none}.pays .intl b{background:rgba(0,0,0,.12)}
/* Motion design : seulement transform/opacity, désactivé si « réduire les animations », jamais sur les annonces (.ad) */
@media (prefers-reduced-motion:no-preference){
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:.3s}
.hero{position:relative;overflow:hidden;isolation:isolate}.hero .wrap{position:relative;z-index:1}
.hero::before{content:"";position:absolute;z-index:0;inset:-40% -20%;pointer-events:none;background:radial-gradient(40% 50% at 20% 30%,rgba(63,196,149,.22),transparent 70%),radial-gradient(35% 45% at 80% 60%,rgba(242,183,52,.16),transparent 70%);animation:oe-aurora 18s ease-in-out infinite alternate}
@keyframes oe-aurora{from{transform:translate3d(-4%,-2%,0) rotate(0deg)}to{transform:translate3d(4%,3%,0) rotate(8deg)}}
.hero h1,.hero .lede,.hero .stats{animation:oe-rise .8s cubic-bezier(.2,.7,.2,1) both}.hero .lede{animation-delay:.08s}.hero .stats{animation-delay:.16s}
@keyframes oe-rise{from{translate:0 16px}to{translate:0 0}}
h1 em{background:linear-gradient(90deg,#F2B734,#FFE29A,#F2B734);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:oe-shine 6s linear infinite}
@keyframes oe-shine{to{background-position:-200% 0}}
.card,.panel,.dest-grid a,.prog,.cv-box{transition:transform .3s cubic-bezier(.2,.7,.2,1),box-shadow .3s,border-color .3s}
.card:hover,.dest-grid a:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(10,107,79,.14);border-color:var(--brand)}
.btn,.tab,.cvband a,nav.top a.cv-link{transition:transform .2s cubic-bezier(.2,.7,.2,1),box-shadow .2s,background-color .2s}
.btn:hover,.cvband a:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.15)}.btn:active,.tab:active{transform:scale(.97)}
.btn.primary,.promo .btn{position:relative;overflow:hidden}.btn.primary::after,.promo .btn::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.4) 50%,transparent 70%);transform:translateX(-120%);transition:transform .7s ease}.btn.primary:hover::after,.promo .btn:hover::after{transform:translateX(120%)}
.chip.new{animation:oe-glow 2.4s ease-in-out infinite}
@keyframes oe-glow{0%,100%{box-shadow:0 0 0 0 rgba(242,183,52,0)}50%{box-shadow:0 0 0 4px rgba(242,183,52,.25)}}
.left.soon{animation:oe-tick 1.6s ease-in-out infinite}
@keyframes oe-tick{0%,100%{opacity:1}50%{opacity:.65}}
.promo .doc.cv{animation:oe-float 7s ease-in-out infinite}.promo .doc.lm{animation:oe-float 7s ease-in-out -3.5s infinite}.promo .rank{animation:oe-float 6s ease-in-out -1.5s infinite}
@keyframes oe-float{0%,100%{translate:0 0}50%{translate:0 -8px}}
.dest-grid .flag{transition:transform .3s}.dest-grid a:hover .flag{transform:scale(1.15) rotate(-6deg)}
@supports (animation-timeline:view()){.list .card,.panel,.dest-grid a,.prog,.cv-box,.promo,article.page h2{animation:oe-reveal linear both;animation-timeline:view();animation-range:entry 0% cover 20%}
@keyframes oe-reveal{from{opacity:0;translate:0 24px}to{opacity:1;translate:0 0}}}
}
`;

const LOGO = `<svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#F2B734"/><path d="M9 22V14h16v8a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2Z" fill="#0B2A24"/><path d="M13 14v-2.5A1.5 1.5 0 0 1 14.5 10h5a1.5 1.5 0 0 1 1.5 1.5V14" stroke="#0B2A24" stroke-width="2" fill="none"/></svg>`;

const enPath = (p) => (p === "/" ? "/en/" : "/en" + p);
function layout({ title, description, pathname, body, jsonld, noindex = false, ogType = "website", enAvailable = true }) {
  const url = SITE + (LANG === "en" ? enPath(pathname) : pathname);
  const alt = enAvailable && !noindex ? `<link rel="alternate" hreflang="fr" href="${SITE + pathname}"><link rel="alternate" hreflang="en" href="${SITE + enPath(pathname)}"><link rel="alternate" hreflang="x-default" href="${SITE + pathname}">` : "";
  const sw = LANG === "en" ? `<span class="lang"><a href="${pathname}" hreflang="fr">FR</a><span>EN</span></span>` : `<span class="lang"><span>FR</span>${enAvailable ? `<a href="${enPath(pathname)}" hreflang="en">EN</a>` : ""}</span>`;
  // Titres ≤ 60 caractères et descriptions ≤ 158 (affichage complet dans Google ; audit claude-seo)
  const clip = (s, n) => {
    s = String(s).replace(/\s+/g, " ").trim();
    if (s.length <= n) return s;
    let c = s.slice(0, n - 1);
    const i = c.lastIndexOf(" ");
    if (i > n * 0.6) c = c.slice(0, i);
    return c.replace(/[\s,;:–(\-|]+$/, "") + "…";
  };
  const withBrand = `${title} | ${NAME}`;
  // Trop long : on retire d'abord la date « (décembre 2026) » finale plutôt que de couper au milieu
  const noDate = String(title).replace(/\s*\([^()]*\d{4}\)\s*$/, "");
  const fullTitle = pathname === "/" ? clip(title, 60) : withBrand.length <= 60 ? withBrand : title.length <= 60 ? title : noDate.length <= 60 ? noDate : noDate.split(" : ")[0].length <= 60 && noDate.includes(" : ") ? noDate.split(" : ")[0] : clip(noDate, 60);
  const metaDesc = (() => {
    const s = String(description).replace(/\s+/g, " ").trim();
    if (s.length <= 158) return s;
    const cut = s.slice(0, 158);
    const dot = cut.lastIndexOf(". ");
    return dot > 90 ? cut.slice(0, dot + 1) : clip(s, 158);
  })();
  description = metaDesc;
  const html = `<!doctype html>
<html lang="${LANG}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${alt}
${noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">'}
<meta property="og:type" content="${ogType}"><meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="${NAME}"><meta property="og:locale" content="${t("fr_FR", "en_US")}"><meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${NAME} : ${t("emplois, stages et bourses d'études en Afrique francophone", "jobs, internships and scholarships in Africa and abroad")}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(fullTitle)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE}/og.png">
<meta name="theme-color" content="#0B2A24">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Source+Sans+3:wght@400;600;700&display=swap">
<link rel="stylesheet" href="/style.css">
${BING_VERIFY ? `<meta name="msvalidate.01" content="${esc(BING_VERIFY)}">` : ""}
${GOATCOUNTER ? `<script data-goatcounter="https://${GOATCOUNTER}.goatcounter.com/count" async src="/count.min.js"></script>` : ""}
${ADSENSE ? `<meta name="google-adsense-account" content="${esc(ADSENSE)}">` : ""}
${ADSENSE && !noindex ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADSENSE)}" crossorigin="anonymous"></script>` : ""}
${(Array.isArray(jsonld) ? jsonld : jsonld ? [jsonld] : []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>
<body>
<header class="site"><div class="wrap"><a class="logo" href="/">${LOGO} ${NAME}</a>
<nav class="top" aria-label="${t("Menu principal", "Main menu")}"><a href="/bourses/">${t("Bourses", "Scholarships")}</a><a href="/emplois/">${t("Emplois", "Jobs")}</a><a href="/stages/">${t("Stages", "Internships")}</a><a href="/formations/">${t("Formations", "Training")}</a><a href="/concours/">${t("Concours", "Competitions")}</a><a href="/ong/">${t("ONG", "NGOs")}</a><a href="/consultances/">${t("Consultances", "Consultancies")}</a><a href="/international/">International</a><a href="/emplois-avec-visa/">${t("Emplois avec visa", "Visa jobs")}</a><a href="/etranger/">${t("Travailler à l'étranger", "Work abroad")}</a><a href="/outil-cv/" class="cv-link">${t("Outil CV", "CV tool")}</a><a href="/guides/">${t("Conseils", "Advice")}</a>${LANG === "fr" ? '<a href="/whatsapp/" class="wa-link">Message du jour</a>' : ""}${sw}</nav></div></header>
${body}
<footer class="site"><div class="wrap">
<nav aria-label="${t("Pages du site", "Site pages")}"><a href="/a-propos/">${t("À propos", "About")}</a><a href="/a-propos/#verification">${t("Comment nous vérifions les offres", "How we check offers")}</a><a href="/guides/eviter-arnaques-bourses-emplois/">${t("Éviter les arnaques", "Avoid scams")}</a><a href="/recruteurs/">${t("Qui recrute ?", "Who is hiring?")}</a><a href="/emplois-avec-visa/">${t("Emplois avec visa parrainé", "Visa-sponsored jobs")}</a><a href="/contact/">Contact</a><a href="/confidentialite/">${t("Confidentialité et cookies", "Privacy and cookies")}</a><a href="/mentions-legales/">${t("Mentions légales", "Legal notice")}</a><a href="/guides/">${t("Conseils", "Advice")}</a><a href="${LINKEDIN}" rel="noopener" target="_blank">${t("Groupe LinkedIn", "LinkedIn group")}</a>${FACEBOOK ? `<a href="${FACEBOOK}" rel="me noopener" target="_blank">Facebook</a>` : ""}</nav>
${COUNTRY_PAGES.length ? `<nav aria-label="${t("Offres par pays", "Jobs by country")}">${t("Offres par pays", "Jobs by country")} : ${COUNTRY_PAGES.map((c) => `<a href="/pays/${c.slug}/">${esc(cname(c.name))}</a>`).join("")}</nav>` : ""}
<div><b>${t("Une opportunité peut changer une vie.", "One opportunity can change a life.")}</b></div>
<div><b>${NAME}</b> ${t("recense chaque jour des offres d'emploi, de stage et des bourses d'études ouvertes aux jeunes et aux professionnels d'Afrique francophone. Service gratuit : postuler ne doit jamais coûter d'argent.", "(\"Job Opportunities\") lists, every day, jobs, internships and scholarships open to young people and professionals in Africa and abroad. Free service: applying should never cost money.")}</div>
<div>${t("Les informations sont relayées à titre indicatif. Vérifiez toujours les dates et les conditions sur le site officiel avant de postuler. Dernière mise à jour : ", "Information is provided for guidance only. Always check dates and conditions on the official website before applying. Last updated: ")}${fmt(data.maj)}.</div>
</div></footer>
</body>
</html>`;
  return LANG === "en" ? localizeLinks(html) : html;
}
// Version anglaise : les liens internes pointent vers /en/… (sauf fichiers techniques et pages sans version anglaise).
const NO_EN = /^\/(en\/|style\.css|favicon\.svg|og\.png|whatsapp\/|guides\/[a-z])/;
function localizeLinks(html) {
  return html.replace(/href="(\/[^"]*)"(?! hreflang)/g, (m, p) => (NO_EN.test(p) ? m : `href="${enPath(p)}"`));
}

// Type de contrat : champ "contrat" s'il existe, sinon déduit du texte de l'offre (mots-clés recherchés : CDI, CDD, consultance…)
function contratOf(o) {
  if (o.contrat) return o.contrat;
  if (o.type === "stage") return "Stage";
  if (o.type !== "emploi") return null;
  const s = `${o.titre} ${o.description || ""} ${o.financement || ""}`;
  if (/consultan|consultance|termes de référence|\bTDR\b/i.test(s)) return "Consultance";
  if (/volontai|\bVNU\b|\bUNV\b/i.test(s)) return "Volontariat";
  if (/intérim|interim/i.test(s)) return "Intérim";
  if (/\bCDI\b|durée indéterminée/i.test(s)) return "CDI";
  if (/\bCDD\b|durée déterminée|\b\d+\s*mois\b/i.test(s)) return "CDD";
  return null;
}
const CONTRAT_EN = { Stage: "Internship", Consultance: "Consultancy", Volontariat: "Volunteer", "Intérim": "Temporary", CDI: "Permanent", CDD: "Fixed-term" };
const CONTRAT_MOTS_EN = { "Temps plein": "Full-time", "Temps partiel": "Part-time", "Emploi permanent": "permanent", "Emploi temporaire": "temporary", "Emploi saisonnier": "seasonal", "Emploi occasionnel": "casual", "Durée déterminée": "fixed-term" };
const contratTxt = (o) => { const c = contratOf(o); return c ? (LANG === "en" ? CONTRAT_EN[c] || c.replace(/Temps plein|Temps partiel|Emploi permanent|Emploi temporaire|Emploi saisonnier|Emploi occasionnel|Durée déterminée/g, (m) => CONTRAT_MOTS_EN[m]) : c) : ""; };
const isConsult = (o) => o.type === "emploi" && contratOf(o) === "Consultance";

function offerCard(o, h = "h2") {
  const isNew = o.publie && Math.round((today - d(o.publie)) / 864e5) <= 2;
  return `<article class="card" data-type="${o.type}" data-text="${esc([F(o, "titre"), o.organisme, F(o, "pays"), F(o, "niveau"), contratTxt(o)].join(" ").toLowerCase())}">
<div class="chips"><span class="chip ${o.type}">${TYPES[o.type]}</span>${isOng(o) ? `<span class="chip ong">${t("ONG", "NGO")}</span>` : ""}${isNew ? `<span class="chip new">${t("Nouveau", "New")}</span>` : ""}${F(o, "financement") ? `<span class="chip full">${esc(F(o, "financement"))}</span>` : ""}</div>
<${h}><a href="/offres/${o.id}/">${esc(F(o, "titre"))}</a></${h}>
<div class="meta"><span>${t("Organisme", "Organization")} : <b>${esc(o.organisme)}</b></span><span>${t("Pays", "Country")} : <b>${esc(F(o, "pays"))}</b></span>${contratTxt(o) ? `<span>${t("Contrat", "Contract")} : <b>${esc(contratTxt(o))}</b></span>` : ""}<span>${t("Niveau", "Profile")} : <b>${esc(F(o, "niveau"))}</b></span></div>
<div class="foot"><span>${t("Date limite", "Deadline")} : <b>${fmt(o.dateLimite)}</b>${badge(o)}</span><a class="btn ghost" href="/offres/${o.id}/">${t("Voir les détails", "View details")}</a></div>
</article>`;
}

// Bloc visuel « Outil CV avec IA » : candidats (CV + lettre) et recruteurs / RH (tri des candidatures)
const promoArt = (rh) => `<div class="art" aria-hidden="true"><div class="doc cv"><span class="ph"></span>CURRICULUM VITAE<i class="m"></i><i class="s"></i><i></i><i class="g"></i><i></i><i class="m"></i><i class="s"></i><i></i><i class="m"></i></div><div class="doc lm">${t("LETTRE DE MOTIVATION", "COVER LETTER")}<i class="s"></i><i></i><i></i><i class="m"></i><i></i><i></i><i class="s"></i><i></i></div>${rh ? `<div class="rank">${t("Classement RH", "HR ranking")}<div><span>1. Candidat A</span><b>92 %</b></div><div><span>2. Candidat B</span><b>85 %</b></div><div><span>3. Candidat C</span><b>71 %</b></div></div>` : ""}</div>`;
function promoCV(kind = "cand") {
  const rh = kind === "rh";
  const href = LANG === "en" ? "/en/outil-cv/" : "/outil-cv/";
  if (rh) return `<aside class="promo rhp" aria-label="${t("Outil RH avec IA", "AI HR tool")}"><div class="pc"><span class="tag">${t("Recruteurs · RH · ONG · cabinets", "Recruiters · HR · NGOs · agencies")}</span><h2>${t("Des dizaines de CV pour un poste ? <em>Classés en quelques minutes</em>", "Dozens of CVs for one job? <em>Ranked in minutes</em>")}</h2><ul>${t("<li>Collez votre fiche de poste : l'IA en extrait les critères clés</li><li>Chaque CV reçoit un score de correspondance et une recommandation</li><li>Vous gardez la décision finale et gagnez du temps sur la présélection</li>", "<li>Paste your job description: the AI extracts the key criteria</li><li>Each CV gets a match score and a recommendation</li><li>You keep the final decision and save time on screening</li>")}</ul><div class="acts"><a class="btn" href="${RESUMEAI_URL}" target="_blank" rel="noopener">${t("Trier mes candidatures", "Sort my applications")}</a><a class="btn ghost" href="${href}">${t("En savoir plus", "Learn more")}</a></div></div>${promoArt(true)}</aside>`;
  return `<aside class="promo" aria-label="${t("Outil CV avec IA", "AI CV tool")}"><div class="pc"><span class="tag">${t("Outil CV avec IA · 3 essais gratuits par jour", "AI CV tool · 3 free tries a day")}</span><h2>${t("CV + lettre de motivation, <em>prêts en quelques minutes</em>", "CV + cover letter, <em>ready in minutes</em>")}</h2><p>${t("Adaptés à chaque offre : collez l'annonce, l'IA met en avant vos vraies expériences et rédige la lettre.", "Tailored to each offer: paste the posting, the AI highlights your real experience and writes the letter.")}</p><ul>${t("<li>CV relu, remis en forme et compatible avec les logiciels de tri</li><li>Lettre de motivation adressée à l'employeur</li><li>Questions d'entretien probables et traduction du CV</li>", "<li>CV proofread, reformatted and ATS-friendly</li><li>Cover letter addressed to the employer</li><li>Likely interview questions and CV translation</li>")}</ul><div class="acts"><a class="btn" href="${RESUMEAI_URL}" target="_blank" rel="noopener">${t("Créer mon CV", "Create my CV")}</a><a class="btn ghost" href="${href}">${t("Recruteurs et RH : trier vos candidatures", "Recruiters and HR: sort applications")}</a></div></div>${promoArt(false)}</aside>`;
}

const sideBar = (open) => {
  const soon = open.filter((o) => { const n = daysLeft(o); return n !== null && n <= 14; }).slice(0, 8);
  return `<aside>
<div class="panel cta"><h2>${t("Votre CV est-il prêt ?", "Is your CV ready?")}</h2><p style="margin:0 0 12px">${t("Créez un CV et une lettre de motivation adaptés à chaque offre avec ResumeAI Pro. Recruteurs : classez vos candidatures automatiquement. 3 essais gratuits par jour.", "Create a CV and cover letter tailored to each offer with ResumeAI Pro. Recruiters: rank your applications automatically. 3 free tries per day.")}</p><a class="btn" href="/outil-cv/">${t("Découvrir l'outil CV", "Discover the CV tool")}</a></div>
<div class="panel"><h2>${t("Clôturent bientôt", "Closing soon")}</h2>${soon.length ? `<ul>${soon.map((o) => `<li><a href="/offres/${o.id}/">${esc(F(o, "titre"))}</a>${badge(o)}</li>`).join("")}</ul>` : `<p>${t("Aucune clôture dans les 14 prochains jours.", "Nothing closes in the next 14 days.")}</p>`}</div>
<div class="panel warn"><h2>${t("Attention aux arnaques", "Beware of scams")}</h2><ul><li>${t("Une vraie offre ne demande jamais de frais par Mobile Money.", "A real offer never asks for fees via Mobile Money.")}</li><li>${t("Postulez uniquement sur le site officiel.", "Apply only on the official website.")}</li><li>${t("Aucun visa n'est « garanti ».", "No visa is ever \"guaranteed\".")}</li></ul><p style="margin:10px 0 0"><a href="/guides/eviter-arnaques-bourses-emplois/">${t("Les 7 signes d'une fausse offre", "7 signs of a fake offer (in French)")}</a></p></div>
${COUNTRY_PAGES.length ? `<div class="panel"><h2>${t("Offres par pays", "Jobs by country")}</h2><ul>${COUNTRY_PAGES.map((c) => `<li><a href="/pays/${c.slug}/">${esc(cname(c.name))}</a> (${c.count})</li>`).join("")}</ul></div>` : ""}
${LANG === "fr" ? `<div class="panel"><h2>Partagez les offres du jour</h2><p style="margin:0 0 12px">Le message du jour est prêt : copiez-le ou envoyez-le directement dans vos groupes WhatsApp.</p><a class="btn primary" href="/whatsapp/">Message WhatsApp du jour</a></div>` : ""}
</aside>`;
};

const filterScript = `<script>
(function(){var cards=[].slice.call(document.querySelectorAll('.list .card'));var tabs=[].slice.call(document.querySelectorAll('.tab'));var q=document.getElementById('q');var empty=document.getElementById('empty');var t='tout';
function apply(){var s=(q&&q.value||'').toLowerCase().trim();var n=0;cards.forEach(function(c){var ok=(t==='tout'||c.dataset.type===t)&&(!s||c.dataset.text.indexOf(s)>-1);c.hidden=!ok;if(ok)n++;});if(empty)empty.hidden=n>0;}
tabs.forEach(function(b){b.addEventListener('click',function(){t=b.dataset.t;tabs.forEach(function(x){x.setAttribute('aria-pressed',x===b)});apply();});});if(q){q.addEventListener('input',apply);function fromUrl(){var u=new URLSearchParams(location.search).get('q')||new URLSearchParams(location.hash.slice(1)).get('q');if(u){q.value=u;apply();}}fromUrl();window.addEventListener('hashchange',function(){fromUrl();var l=document.getElementById('liste')||q;l.scrollIntoView({behavior:'smooth'});});}})();
</script>`;

function listPage({ pathname, title, h1, lede, items, all, showTabs, extraLd = [], seoBlock = "" }) {
  const counts = { tout: items.length, bourse: 0, emploi: 0, stage: 0, formation: 0 };
  items.forEach((o) => counts[o.type]++);
  const body = `<section class="hero"><div class="wrap">
<h1>${h1}</h1><p class="lede">${lede}</p>
<div class="stats"><div><b>${all.filter(isOpen).length}</b>${t("offres ouvertes", "open offers")}</div><div><b>${all.filter((o) => isOpen(o) && o.type === "bourse").length}</b>${t("bourses", "scholarships")}</div><div><b>${all.filter((o) => isOpen(o) && o.type !== "bourse").length}</b>${t("emplois et stages", "jobs and internships")}</div><div><b>${fmt(data.maj)}</b>${t("dernière mise à jour", "last update")}</div></div>
</div></section>
${countryBar(pathname)}
<div class="cvband"><div class="wrap"><span>${t("📄 Candidats : un CV adapté à chaque offre. 👔 Recruteurs : triez vos candidatures avec l'IA.", "📄 Candidates: a CV tailored to each offer. 👔 Recruiters: sort applications with AI.")}</span><a href="/outil-cv/">${t("Découvrir l'outil CV", "Discover the CV tool")}</a></div></div>
<div class="tools"><div class="wrap">
${showTabs ? `<div role="group" aria-label="${t("Type d'offre", "Offer type")}" style="display:flex;gap:6px;flex-wrap:wrap">${["tout", ...ALL_TYPES].filter((k) => k === "tout" || counts[k] > 0).map((k) => `<button class="tab" type="button" data-t="${k}" aria-pressed="${k === "tout"}">${k === "tout" ? t("Tout", "All") : TYPES_PL[k]} (${counts[k]})</button>`).join("")}</div>` : ""}
<input type="search" id="q" placeholder="${t("Rechercher : pays, organisme, niveau…", "Search: country, organization, profile…")}" aria-label="${t("Rechercher une offre", "Search offers")}">
</div></div>
<main class="wrap layout"><section aria-label="${t("Offres", "Offers")}"><div class="list">
${items.map((o, i) => offerCard(o) + (i === 5 ? promoCV("cand") : i === 17 ? promoCV("rh") : "")).join("\n")}
</div><p class="empty" id="empty" ${items.length ? "hidden" : ""}>${t("Aucune offre ne correspond. Essayez un autre mot-clé.", "No matching offer. Try another keyword.")}</p>${seoBlock}</section>
${sideBar(all.filter(isOpen))}</main>${filterScript}`;
  return layout({
    title, description: lede.replace(/<[^>]+>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"), pathname, body,
    jsonld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: SITE + (LANG === "en" ? enPath(pathname) : pathname), inLanguage: LANG, dateModified: data.maj,
      mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.slice(0, 50).map((o, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}${LANG === "en" ? "/en" : ""}/offres/${o.id}/`, name: F(o, "titre") })) } }, ...extraLd],
  });
}

function countryBar(current) {
  if (!COUNTRY_PAGES.length) return "";
  const nIntl = all.filter(isOpen).filter(isInternational).length;
  const link = (href, cls, label, n) => `<li><a class="${cls}" href="${href}"${href === current ? ' aria-current="page"' : ""}>${label} <b>${n}</b></a></li>`;
  return `<nav class="pays" aria-label="${t("Offres par pays", "Jobs by country")}"><div class="wrap"><h2>🌍 ${t("Choisissez votre pays", "Choose your country")}</h2><ul>
${link("/international/", "intl", "🌐 International", nIntl)}
<li><a class="intl" href="/emplois-avec-visa/"${current === "/emplois-avec-visa/" ? ' aria-current="page"' : ""}>🛂 ${t("Avec visa parrainé", "Visa sponsored")}</a></li>
${COUNTRY_PAGES.map((c, i) => link(`/pays/${c.slug}/`, `c${i % 10}`, esc(cname(c.name)), c.count)).join("\n")}
</ul>
${PROG.length ? `<h2 class="second">✈️ ${t("Travailler à l'étranger : programmes officiels de recrutement", "Work abroad: official recruitment programmes")}</h2><ul>${PROG.map((p) => `<li><a class="abroad" href="/etranger/${p.slug}/"${`/etranger/${p.slug}/` === current ? ' aria-current="page"' : ""}>${p.drapeau} ${esc(PT(p, "nom"))}</a></li>`).join("")}</ul>` : ""}
</div></nav>`;
}

// Champ d'une destination ou d'un programme dans la langue courante (sous-objet "en").
const PT = (x, k) => (LANG === "en" && x.en && x.en[k] != null ? x.en[k] : x[k]);
function breadcrumbLd(trail) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + (LANG === "en" ? enPath(u) : u) })) };
}


const ISO = { "RD Congo": "CD", "Sénégal": "SN", "Tchad": "TD", "Rwanda": "RW", "Niger": "NE", "Togo": "TG", "Mali": "ML", "Cameroun": "CM", "Burkina Faso": "BF", "Madagascar": "MG", "Bénin": "BJ", "Afrique du Sud": "ZA", "Éthiopie": "ET", "France": "FR", "Côte d'Ivoire": "CI", "Burundi": "BI", "Mauritanie": "MR", "République centrafricaine": "CF", "Guinée": "GN", "Gabon": "GA", "Congo": "CG", "Kenya": "KE", "Nigeria": "NG", "Sierra Leone": "SL", "Ghana": "GH", "Maroc": "MA", "Tunisie": "TN", "Haïti": "HT", "Liban": "LB", "Centrafrique": "CF", "Guinée-Bissau": "GW", "République du Congo": "CG", "Congo-Brazzaville": "CG", "Djibouti": "DJ", "Canada": "CA", "Allemagne": "DE", "Luxembourg": "LU", "Belgique": "BE", "Royaume-Uni": "GB", "Portugal": "PT", "Gambie": "GM", "Égypte": "EG", "Ouganda": "UG", "Algérie": "DZ", "Somalie": "SO", "Soudan du Sud": "SS", "États-Unis": "US", "Mozambique": "MZ", "Suisse": "CH", "Pays-Bas": "NL", "Chine": "CN", "Taïwan": "TW" };
// Type d'emploi pour Google, déduit uniquement de ce que dit l'annonce (contrat, grade ONU, « temps plein »…). Rien n'est deviné.
function employmentTypeOf(o) {
  const c = contratOf(o) || "";
  const txt = `${o.contrat || ""} ${o.titre} ${o.description || ""} ${o.financement || ""}`;
  const out = new Set();
  if (c === "Stage" || o.type === "stage") out.add("INTERN");
  else if (/^Volontariat/.test(c) || /\bVNU\b|\bUNV\b|volontaire/i.test(txt)) out.add("VOLUNTEER");
  else if (/^Consultance/.test(c)) out.add("CONTRACTOR");
  else {
    if (/^(CDD|Intérim)|temporaire|durée déterminée|temporary/i.test(c)) out.add("TEMPORARY");
    if (/^CDI|durée (in)?déterminée illimitée|durée illimitée|indéterminée/i.test(c)) out.add("FULL_TIME");
    if (/temps plein|full[- ]time/i.test(txt)) out.add("FULL_TIME");
    if (/temps partiel|mi-temps|part[- ]time/i.test(txt)) out.add("PART_TIME");
    // Postes de fonctionnaires ONU (grades P-, G-, D-, FS-, NO-) : contrats de travail à temps plein.
    const grade = /\((?:P|G|D|FS|GS|NO|SB|LICA)-?\s?\d|\((?:NO|NOA|NOB|NOC|NOD)-?[A-D]?\)|\bP-?[1-5]\b|\bG-?[2-7]\b|\bD-?[12]\b|\bNO-?[A-D]\b|\bICS[- ]?\d/;
    if (!out.has("PART_TIME") && (grade.test(o.titre) || grade.test(o.niveau || ""))) out.add("FULL_TIME");
    if (/emploi permanent|permanent employment/i.test(c)) out.add("FULL_TIME");
    if (/saisonnier|seasonal/i.test(c)) out.add("TEMPORARY");
  }
  const a = [...out];
  return a.length ? (a.length === 1 ? a[0] : a) : undefined;
}
function jobPosting(o) {
  if (!["emploi", "stage"].includes(o.type) || !o.dateLimite || !isOpen(o)) return null;
  const cc = ISO[countryOf(o)];
  if (!cc) return null;
  const city = (o.pays.match(/\(([^)]+)\)/) || [])[1];
  // Une ou plusieurs villes, telles qu'écrites dans l'annonce (« Mali (Bamako, Mopti) » donne deux lieux). Aucune ville n'est inventée.
  // « Oakville, ON » (Canada) : une seule ville, suivie du code de la province.
  const prov = city && city.match(/^(.+?),\s*([A-Z]{2})$/);
  const cities = prov ? [prov[1].trim()] : city && !/à définir|localités|plusieurs|divers/i.test(city) ? city.split(/,\s*|\s*\/\s*|\s+(?:et|ou)\s+/).map((c) => c.trim()).filter((c) => c && c.length < 40).slice(0, 6) : [];
  const place = (loc) => ({ "@type": "Place", address: { "@type": "PostalAddress", addressCountry: cc, ...(loc ? { addressLocality: loc } : {}), ...(loc && prov ? { addressRegion: prov[2] } : {}) } });
  const places = cities.length ? cities.map(place) : [place(null)];
  return {
    "@context": "https://schema.org", "@type": "JobPosting",
    title: F(o, "titre"), description: `<p>${esc(F(o, "description"))}</p><p>${t("Niveau", "Profile")} : ${esc(F(o, "niveau"))}. ${esc(F(o, "financement") || "")}</p>`,
    datePosted: o.publie, validThrough: `${o.dateLimite}T23:59:00`,
    employmentType: employmentTypeOf(o),
    hiringOrganization: { "@type": "Organization", name: o.organisme },
    jobLocation: places.length > 1 ? places : places[0],
    directApply: false, url: `${SITE}${LANG === "en" ? "/en" : ""}/offres/${o.id}/`,
  };
}

function offerPage(o, all) {
  const n = daysLeft(o);
  // Offres liées : d'abord le même pays, puis le même type, en partant d'un point différent pour chaque offre,
  // afin que chaque fiche reçoive plusieurs liens internes (et pas toujours les 4 mêmes offres).
  const rot = (arr) => { if (!arr.length) return arr; const k = parseInt(shortCode(o.id), 36) % arr.length; return [...arr.slice(k), ...arr.slice(0, k)]; };
  const pays0 = (x) => (x.pays || "").split(" (")[0];
  const others = all.filter((x) => x.id !== o.id && isOpen(x));
  const samePays = rot(others.filter((x) => pays0(x) === pays0(o))).slice(0, 3);
  const related = [...samePays, ...rot(others.filter((x) => x.type === o.type && !samePays.includes(x)))].slice(0, 6);
  const typeLink = { bourse: "/bourses/", emploi: "/emplois/", stage: "/stages/", formation: "/formations/" }[o.type];
  const shareText = `${F(o, "titre")} – ${t("date limite", "deadline")} : ${fmt(o.dateLimite)}. ${t("Détails", "Details")} : ${SITE}${LANG === "en" ? "/en" : ""}/offres/${o.id}/`;
  const tips = LANG === "en" ? {
    bourse: ["Check that your nationality, age and degree match the criteria.", "Prepare transcripts, translated diplomas if needed, passport and recommendation letters.", "Take care of your motivation letter: it often makes the difference."],
    emploi: ["Read the full job description and tailor your CV to the required skills.", "Prepare concrete examples of your achievements for the interview.", "Apply before the deadline: some offers close earlier."],
    formation: ["Check whether the training is free, online or in person, and whether it gives a certificate.", "Note the prerequisites (level, language, computer, internet connection).", "Block time every week: online training requires regularity."],
    stage: ["Check the duration, pay and required level of study.", "Attach a short letter explaining what you want to learn.", "Ask a teacher or former supervisor for a recommendation letter."],
  }[o.type] : {
    bourse: ["Vérifiez que votre nationalité, votre âge et votre diplôme correspondent aux critères.", "Préparez relevés de notes, diplômes traduits si nécessaire, passeport et lettres de recommandation.", "Soignez la lettre de motivation : c'est souvent elle qui fait la différence."],
    emploi: ["Lisez la fiche de poste en entier et adaptez votre CV aux compétences demandées.", "Préparez des exemples concrets de vos réalisations pour l'entretien.", "Postulez avant la date limite : certaines offres ferment plus tôt."],
    formation: ["Vérifiez si la formation est gratuite, en ligne ou en présentiel, et si elle délivre un certificat.", "Notez les prérequis (niveau, langue, ordinateur, connexion internet).", "Bloquez du temps chaque semaine : une formation en ligne demande de la régularité."],
    stage: ["Vérifiez la durée, la rémunération et le niveau d'études demandé.", "Joignez une lettre courte qui explique ce que vous voulez apprendre.", "Demandez une lettre de recommandation à un enseignant ou un ancien encadrant."],
  }[o.type];
  const body = `<main class="wrap layout"><div>
<nav class="crumbs" aria-label="${t("Fil d'Ariane", "Breadcrumb")}"><a href="/">${t("Accueil", "Home")}</a> › <a href="${typeLink}">${TYPES_PL[o.type]}</a>${countryPage(o) ? ` › <a href="/pays/${countryPage(o).slug}/">${esc(cname(countryPage(o).name))}</a>` : ""} › ${recruiterPage(o) ? `<a href="/recruteurs/${recruiterPage(o).slug}/">${esc(o.organisme)}</a>` : esc(o.organisme)}</nav>
<article class="page">
<div class="chips"><span class="chip ${o.type}">${TYPES[o.type]}</span>${isOng(o) ? `<span class="chip ong">${t("ONG", "NGO")}</span>` : ""}${F(o, "financement") ? `<span class="chip full">${esc(F(o, "financement"))}</span>` : ""}</div>
<h1>${esc(F(o, "titre"))}</h1>
${LANG === "en" && !hasEN(o) ? `<p class="notice">The details of this offer are only available in French for now. The official posting is linked below.</p>` : ""}
${n !== null && n < 0 ? `<p class="notice">${t("Cette offre est clôturée depuis le", "This offer closed on")} ${fmt(o.dateLimite)}. ${t("Consultez les", "See the")} <a href="${typeLink}">${t("offres ouvertes", "open offers")}</a>.</p>` : ""}
<dl class="facts"><dt>${t("Organisme", "Organization")}</dt><dd>${esc(o.organisme)}${recruiterPage(o) ? ` · <a href="/recruteurs/${recruiterPage(o).slug}/">${t(`Toutes les offres ${esc(recruiterPage(o).short)}`, `All ${esc(recruiterPage(o).short)} jobs`)}</a>` : ""}</dd><dt>${t("Pays / lieu", "Country / location")}</dt><dd>${esc(F(o, "pays"))}</dd>${contratTxt(o) ? `<dt>${t("Type de contrat", "Contract type")}</dt><dd>${esc(contratTxt(o))}</dd>` : ""}<dt>${t("Niveau d'études / profil", "Education / profile")}</dt><dd>${esc(F(o, "niveau"))}</dd><dt>${t("Financement", "Pay / funding")}</dt><dd>${esc(F(o, "financement") || t("Non précisé", "Not specified"))}</dd><dt>${t("Date limite", "Deadline")}</dt><dd>${fmt(o.dateLimite)} ${badge(o)}</dd><dt>${t("Vérifiée et publiée le", "Checked and published on")}</dt><dd>${fmt(o.publie)}</dd></dl>
<h2>${t("Présentation", "Overview")}</h2><p>${esc(F(o, "description"))}</p>
${Array.isArray(F(o, "missions")) && F(o, "missions").length ? `<h2>${t("Missions principales", "Main duties")}</h2><ul>${F(o, "missions").map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
${Array.isArray(F(o, "profil")) && F(o, "profil").length ? `<h2>${t("Profil recherché", "Profile sought")}</h2><ul>${F(o, "profil").map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
${F(o, "conseil") ? `<h2>${t("Notre conseil pour ce poste", "Our advice for this job")}</h2><p>${esc(F(o, "conseil"))}</p>` : ""}
<h2>${t("Comment postuler", "How to apply")}</h2>${F(o, "postuler") ? `<p>${esc(F(o, "postuler"))}</p>` : ""}<p>${t(`La candidature se fait directement auprès de l'organisme, sur la page officielle ci-dessous. ${NAME} ne collecte aucun dossier et ne demande aucun paiement.`, `You apply directly to the organization, on the official page below. ${NAME} does not collect applications and never asks for payment.`)}</p>
<p><a class="btn primary" href="${esc(o.lien)}" target="_blank" rel="noopener nofollow">${t("Voir l'offre officielle", "View the official posting")}</a></p>
${promoCV(o.type === "emploi" && /recrut|rh|ressources humaines|human resources/i.test(F(o, "titre")) ? "rh" : "cand")}
<h2>${t("Nos conseils pour cette candidature", "Our tips for this application")}</h2><ul>${tips.map((x) => `<li>${x}</li>`).join("")}<li>${t("Besoin d'un CV ou d'une lettre adaptés ?", "Need a tailored CV or cover letter?")} <a href="${RESUMEAI_URL}" target="_blank" rel="noopener">ResumeAI Pro</a> ${t("vous aide à les préparer.", "helps you prepare them.")}</li></ul>
<p class="notice">${t("Les dates et conditions peuvent changer. Vérifiez-les sur le site officiel avant d'envoyer votre dossier.", "Dates and conditions may change. Check them on the official website before sending your application.")}</p>
<div class="share"><a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener">${t("Partager sur WhatsApp", "Share on WhatsApp")}</a><a class="btn ghost" href="https://t.me/share/url?url=${encodeURIComponent(`${SITE}${LANG === "en" ? "/en" : ""}/offres/${o.id}/`)}&text=${encodeURIComponent(F(o, "titre"))}" target="_blank" rel="noopener">${t("Partager sur Telegram", "Share on Telegram")}</a></div>
</article>
${related.length ? `<h2 style="font-family:var(--display);margin:28px 0 12px">${t("Offres similaires encore ouvertes", "Similar open offers")}</h2><div class="list">${related.map((x) => offerCard(x, "h3")).join("")}</div>` : ""}
</div>${sideBar(all.filter(isOpen))}</main>`;
  return layout({
    title: (() => {
      // En anglais, un intitulé non traduit reprend le type d'offre pour ne pas doubler le titre français
      const tt = LANG === "en" && F(o, "titre") === o.titre ? `${TYPES[o.type]}: ${o.titre}` : F(o, "titre");
      // Le nom de l'organisme n'est ajouté que s'il n'est pas déjà dans l'intitulé (évite « Comptable – CGCINT Togo… – CGCINT Togo »)
      const withOrg = (tx, x) => { const org = x.organisme.split(" (")[0]; return tx.toLowerCase().includes(org.toLowerCase()) ? tx : `${tx} – ${org}`; };
      const a = withOrg(tt, o);
      // Deux offres ouvertes avec le même titre (même poste, même organisme) : on ajoute le lieu
      const baseOf = (x) => { const tx = LANG === "en" && F(x, "titre") === x.titre ? `${TYPES[x.type]}: ${x.titre}` : F(x, "titre"); return withOrg(tx, x); };
      const clash = isOpen(o) && all.some((x) => x.id !== o.id && isOpen(x) && baseOf(x) === a);
      // Titre trop long : on garde le lieu à la fin pour que deux offres du même poste restent distinctes
      const lieu = (F(o, "pays") || "").replace(/\s*\(([^)]*)\).*/, (m, v) => ` (${v.split(",")[0]})`).trim();
      const place = lieu.length <= 28 ? lieu : lieu.split(" (")[0];
      // Intitulé qui contient déjà l'organisme : on ajoute le lieu pour que le titre ne soit pas identique au H1
      if (a === tt && !clash) {
        const suf = place && !tt.toLowerCase().includes(place.split(" (")[0].toLowerCase()) ? place : t("recrutement", "job opening");
        if (`${tt} – ${suf}`.length <= 60) return `${tt} – ${suf}`;
        // Lieu trop long : suffixe court, pour que le titre reste différent du H1 (avertissement Vigie SEO du 28/12/2026)
        for (const s of [t("recrutement", "job opening"), t("offre", "job")]) if (`${tt} – ${s}`.length <= 60) return `${tt} – ${s}`;
      }
      if (a.length <= 60 && !clash) return a;
      const room = 60 - place.length - 3;
      if (tt.length <= room) return `${tt} – ${place}`;
      let c = tt.slice(0, room - 1); const k = c.lastIndexOf(" "); if (k > room * 0.5) c = c.slice(0, k);
      return `${c.replace(/[\s,;:–(\-]+$/, "")}… – ${place}`;
    })(),
    description: `${F(o, "titre")} : ${TYPES[o.type].toLowerCase()} – ${o.organisme}, ${F(o, "pays")}. ${t("Date limite", "Deadline")} : ${fmt(o.dateLimite)}. ${F(o, "description")}`.slice(0, 300),
    pathname: `/offres/${o.id}/`, body, ogType: "article",
    // Offre clôturée : hors de l'index Google (elle reste visible pour les liens partagés)
    noindex: !isOpen(o),
    jsonld: [breadcrumbLd([[t("Accueil", "Home"), "/"], [TYPES_PL[o.type], typeLink], ...(countryPage(o) ? [[cname(countryPage(o).name), `/pays/${countryPage(o).slug}/`]] : []), [F(o, "titre"), `/offres/${o.id}/`]]), jobPosting(o) || { "@context": "https://schema.org", "@type": "Article", headline: F(o, "titre"), datePublished: o.publie, dateModified: data.maj, inLanguage: LANG, publisher: { "@type": "Organization", name: NAME, url: SITE }, mainEntityOfPage: `${SITE}${LANG === "en" ? "/en" : ""}/offres/${o.id}/` }],
  });
}

function readArticles() {
  return fs.readdirSync("articles").filter((f) => f.endsWith(".html")).map((f) => {
    const raw = fs.readFileSync(path.join("articles", f), "utf8");
    const meta = JSON.parse(raw.match(/^<!--(.*?)-->/s)[1]);
    return { slug: f.replace(/\.html$/, ""), ...meta, html: raw.replace(/^<!--.*?-->/s, "").trim() };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function simplePage(pathname, title, description, inner, opts = {}) {
  return layout({ title, description, pathname, noindex: opts.noindex, enAvailable: opts.enAvailable !== false, body: `<main class="wrap" style="padding-block:28px 50px"><article class="page"><h1>${esc(opts.h1 || title)}</h1>${inner}</article></main>` });
}

// Code court et stable pour chaque offre (liens /o/<code>/ plus courts dans WhatsApp).
const shortCode = (id) => { let h = 2166136261; for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36).padStart(7, "0").slice(-7); };
const shortUrl = (o) => `${SITE}/o/${shortCode(o.id)}/`;
// Message WhatsApp du jour, découpé en parties courtes (8 offres max) pour que tous les liens restent cliquables.
const WA_PER_PART = 8;
function whatsappParts(open) {
  const fresh = open.filter((o) => o.publie === data.maj);
  const soon = open.filter((o) => { const n = daysLeft(o); return n !== null && n <= 3 && o.publie !== data.maj; }).sort((a, b) => daysLeft(a) - daysLeft(b)).slice(0, 8);
  const line = (o) => `▪️ *${o.titre}*\n${o.pays} · Date limite : ${fmt(o.dateLimite)}\n${shortUrl(o)}`;
  const blocks = [...fresh.map((o) => ["🆕 *Nouvelles offres du jour*", o]), ...soon.map((o) => ["⏰ *Dernière chance (clôture dans 3 jours ou moins)*", o])];
  const chunks = [];
  for (let i = 0; i < blocks.length; i += WA_PER_PART) chunks.push(blocks.slice(i, i + WA_PER_PART));
  if (!chunks.length) chunks.push([]);
  const total = chunks.length;
  return chunks.map((chunk, k) => {
    let t = `🎓💼 *OPPORTUNITÉ D'EMPLOIS – ${fmt(data.maj).toUpperCase()}*${total > 1 ? ` (${k + 1}/${total})` : ""}\n`;
    let section = "";
    for (const [title, o] of chunk) {
      if (title !== section) { t += `\n${title}\n`; section = title; }
      t += `\n${line(o)}\n`;
    }
    if (k === total - 1) t += `\n📋 Toutes les offres ouvertes (${open.length}) :\n${SITE}\n\n⚠️ Postuler est toujours GRATUIT. Ne payez jamais de « frais de dossier ».\n💼 Rejoignez notre groupe LinkedIn :\n${LINKEDIN}\n📲 Partagez ce message à vos amis : une opportunité peut changer une vie !`;
    else t += `\n➡️ Suite dans le message ${k + 2}/${total}`;
    return t;
  });
}

// ─── Construction ───
fs.rmSync(OUT, { recursive: true, force: true });
const write = (p, content) => { const f = path.join(OUT, LANG === "en" && !/^(style\.css|favicon\.svg|sitemap\.xml|robots\.txt|ads\.txt)$/.test(p) ? "en/" + p : p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };

const all = [...data.offres].sort((a, b) => (a.dateLimite || "9999").localeCompare(b.dateLimite || "9999"));
const open = all.filter(isOpen);
const articles = readArticles();
const DE = { "Togo": "au Togo", "Bénin": "au Bénin", "Sénégal": "au Sénégal", "Niger": "au Niger", "Mali": "au Mali", "Tchad": "au Tchad", "Cameroun": "au Cameroun", "Burkina Faso": "au Burkina Faso", "Burundi": "au Burundi", "Rwanda": "au Rwanda", "Gabon": "au Gabon", "Congo": "au Congo", "Kenya": "au Kenya", "Nigeria": "au Nigeria", "Sierra Leone": "en Sierra Leone", "Ghana": "au Ghana", "Maroc": "au Maroc", "Liban": "au Liban", "RD Congo": "en RD Congo", "Côte d'Ivoire": "en Côte d'Ivoire", "Guinée": "en Guinée", "Mauritanie": "en Mauritanie", "République centrafricaine": "en Centrafrique", "Madagascar": "à Madagascar", "Haïti": "en Haïti", "Tunisie": "en Tunisie", "Éthiopie": "en Éthiopie", "Afrique du Sud": "en Afrique du Sud", "Gambie": "en Gambie", "Égypte": "en Égypte", "Ouganda": "en Ouganda", "Algérie": "en Algérie", "Somalie": "en Somalie", "Soudan du Sud": "au Soudan du Sud", "États-Unis": "aux États-Unis", "Mozambique": "au Mozambique", "Suisse": "en Suisse", "Pays-Bas": "aux Pays-Bas", "Chine": "en Chine", "Taïwan": "à Taïwan" };
const countryCounts = {};
open.forEach((o) => { const c = countryOf(o); if (DE[c]) countryCounts[c] = (countryCounts[c] || 0) + 1; });
const COUNTRY_PAGES = Object.entries(countryCounts).filter(([, n]) => n >= 2).sort((a, b) => (b[0] === "Togo") - (a[0] === "Togo") || b[1] - a[1]).map(([name, count]) => ({ name, count, slug: slug(name), de: DE[name] }));
const countryPage = (o) => COUNTRY_PAGES.find((c) => c.name === countryOf(o));

// Pages « Recrutement <organisation> » : la plupart des recherches qui mènent au site sont « <organisme> recrutement »
// (GSC : oim recrutement, world vision recrutement, cofina togo recrutement…). Une page par employeur ayant au moins
// une offre ouverte et au moins deux offres connues. Les variantes de nom sont regroupées.
const ORG_GROUPS = [
  ["PAM", "Programme alimentaire mondial", ["programme alimentaire mondial", "pam", "wfp", "world food programme"]],
  ["OIM", "Organisation internationale pour les migrations", ["organisation internationale pour les migrations", "oim", "iom"]],
  ["OMS", "Organisation mondiale de la Santé", ["organisation mondiale de la santé", "oms", "who"]],
  ["UNHCR", "Haut-Commissariat des Nations Unies pour les réfugiés", ["haut-commissariat des nations unies pour les réfugiés", "hcr", "unhcr"]],
  ["PNUD", "Programme des Nations Unies pour le développement", ["pnud", "undp", "programme des nations unies pour le développement"]],
  ["OIT", "Organisation internationale du Travail", ["organisation internationale du travail", "oit", "ilo"]],
  ["FAO", "Organisation des Nations Unies pour l'alimentation et l'agriculture", ["fao", "organisation des nations unies pour l'alimentation et l'agriculture"]],
  ["VNU", "Programme des Volontaires des Nations Unies", ["programme des volontaires des nations unies", "vnu", "unv"]],
  ["World Vision", "World Vision", ["world vision", "world vision international"]],
  ["IRC", "International Rescue Committee", ["international rescue committee", "irc"]],
  ["DRC", "Conseil danois pour les réfugiés (Danish Refugee Council)", ["danish refugee council", "conseil danois pour les réfugiés", "drc"]],
  ["NRC", "Conseil norvégien pour les réfugiés", ["conseil norvégien pour les réfugiés", "norwegian refugee council", "nrc"]],
  ["MSF", "Médecins Sans Frontières", ["médecins sans frontières", "msf"]],
  ["ACF", "Action contre la Faim", ["action contre la faim", "acf"]],
  ["CICR", "Comité international de la Croix-Rouge", ["comité international de la croix-rouge", "cicr", "icrc"]],
  ["FICR", "Fédération internationale de la Croix-Rouge", ["fédération internationale de la croix-rouge", "fédération internationale des sociétés de la croix-rouge et du croissant-rouge", "ficr", "ifrc"]],
  ["UNICEF", "Fonds des Nations Unies pour l'enfance", ["unicef", "fonds des nations unies pour l'enfance"]],
  ["Save the Children", "Save the Children", ["save the children", "save the children international"]],
  ["CRS", "Catholic Relief Services", ["catholic relief services", "crs"]],
  ["HI", "Humanité & Inclusion (Handicap International)", ["humanité & inclusion", "handicap international", "humanity & inclusion"]],
  ["Banque mondiale", "Banque mondiale", ["banque mondiale", "world bank", "groupe de la banque mondiale"]],
  // Ajouts du 14/12 (volumes Google Ads, Togo + Afrique francophone) : plan international recrutement 390/mois, ecobank recrutement 320/mois…
  ["Plan International", "Plan International", ["plan international", "plan international niger", "plan international togo"]],
  ["Ecobank", "Ecobank", ["ecobank", "ecobank togo"]],
  ["UNFPA", "Fonds des Nations Unies pour la population", ["unfpa", "fonds des nations unies pour la population"]],
  ["Enabel", "Enabel (Agence belge de développement)", ["enabel"]],
  ["HCDH", "Haut-Commissariat des Nations Unies aux droits de l'homme", ["hcdh", "haut-commissariat aux droits de l'homme", "haut-commissariat des nations unies aux droits de l'homme"]],
  ["BAD", "Banque africaine de développement", ["banque africaine de développement", "bad", "afdb"]],
  ["CARE", "CARE International", ["care", "care international", "care international bénin/togo", "care nederland"]],
];
const ORG_ALIAS = new Map(ORG_GROUPS.flatMap(([short, full, keys]) => keys.map((k) => [k, { short, full }])));
const orgOf = (o) => {
  const base = String(o.organisme || "").split(" (")[0].replace(/\s+/g, " ").trim();
  const g = ORG_ALIAS.get(base.toLowerCase());
  return g ? { short: g.short, full: g.full } : { short: base, full: base };
};
const orgGroups = {};
for (const o of all) { const g = orgOf(o); (orgGroups[g.short] ||= { ...g, items: [] }).items.push(o); }
const RECRUITER_PAGES = Object.values(orgGroups)
  .map((g) => ({ ...g, slug: slug(g.short), open: g.items.filter(isOpen) }))
  .filter((g) => g.slug && g.open.length >= 1 && g.items.length >= 2)
  .sort((a, b) => b.open.length - a.open.length || a.short.localeCompare(b.short));
const recruiterPage = (o) => RECRUITER_PAGES.find((r) => r.short === orgOf(o).short);

// Fichiers communs (une seule fois).
write("style.css", CSS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}").trim());
if (fs.existsSync("static")) for (const f of fs.readdirSync("static")) fs.copyFileSync(path.join("static", f), path.join(OUT, f));
write("favicon.svg", LOGO.replace('width="30" height="30" ', 'xmlns="http://www.w3.org/2000/svg" '));
const intl = open.filter(isInternational);
const deIn = (c) => (LANG === "en" ? `in ${cname(c.name)}` : c.de);

function buildLang() {
  // FAQ de l'accueil : réponses courtes et factuelles, faciles à citer par Google et par les assistants IA
  const homeFaq = LANG === "en" ? [
    ["How do I find a job in Togo?", `Opportunité d'Emplois lists ${open.filter((o) => /^Togo/.test(o.pays)).length} open offers in Togo today, checked every morning on Togolese job sites and official recruitment portals. Each listing links to the original posting; you always apply directly to the employer.`],
    ["Is the site free?", "Yes. Browsing, applying and the daily WhatsApp message are free and require no sign-up. A real employer never asks you to pay to apply."],
    ["Where can I find scholarships and internships for Africans?", `The Scholarships and Internships pages list ${open.filter((o) => o.type === "bourse").length} scholarships and ${open.filter((o) => o.type === "stage").length} internships that are open now, including fully funded programmes abroad, with their deadlines.`],
    ["How are offers checked?", "An offer is published only if the employer is named, the way to apply is clear and the deadline has not passed. For the UN, NGOs and large organizations, the link always points to their official recruitment portal."],
  ] : [
    ["Comment trouver un emploi au Togo ?", `Opportunité d'Emplois publie aujourd'hui ${open.filter((o) => /^Togo/.test(o.pays)).length} offres ouvertes au Togo, vérifiées chaque matin sur les sites d'emploi togolais et les portails de recrutement officiels. Chaque fiche renvoie vers l'annonce d'origine : vous postulez toujours directement auprès de l'employeur.`],
    ["Le site est-il gratuit ?", "Oui. La consultation, la candidature et le message WhatsApp du jour sont gratuits et sans inscription. Un vrai employeur ne demande jamais d'argent pour postuler."],
    ["Où trouver des bourses d'études et des stages pour les Africains ?", `Les pages Bourses et Stages listent ${open.filter((o) => o.type === "bourse").length} bourses et ${open.filter((o) => o.type === "stage").length} stages ouverts en ce moment, dont des programmes entièrement financés à l'étranger, avec leur date limite.`],
    ["Comment les offres sont-elles vérifiées ?", "Une offre n'est publiée que si l'employeur est nommé, si la façon de postuler est claire et si la date limite n'est pas dépassée. Pour l'ONU, les ONG et les grandes organisations, le lien mène toujours à leur portail officiel de recrutement."],
  ];
  const homeFaqHtml = `<section class="page" style="margin-top:28px"><h2>${t("Questions fréquentes", "Frequently asked questions")}</h2>${homeFaq.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join("")}</section>`;
  write("index.html", listPage({ pathname: "/", title: t(`Emploi Togo, Sénégal, Abidjan et stages (${MOIS_MAJ()})`, `Jobs in Togo and Africa, scholarships (${MOIS_MAJ()})`), h1: t("Emplois, stages et <em>bourses d'études</em>, mis à jour chaque jour.", "Jobs, internships and <em>scholarships</em>, updated every day."), lede: t(`${open.length} offres d'emploi, stages, bourses et concours au Togo et en Afrique, vérifiés chaque matin, avec le lien officiel. Gratuit, sans inscription.<br>Accès rapide : <a href="/pays/togo/" style="color:#F2B734">Togo</a> · <a href="/pays/senegal/" style="color:#F2B734">Sénégal (Dakar)</a> · <a href="/pays/cote-d-ivoire/" style="color:#F2B734">Côte d'Ivoire (Abidjan)</a> · <a href="/stages/" style="color:#F2B734">Stages</a>`, "Open offers for young people and professionals in Africa and abroad, each with a link to the official source. Free service, no sign-up."), items: open, all, showTabs: true, seoBlock: homeFaqHtml, extraLd: [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: homeFaq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
    { "@context": "https://schema.org", "@type": "WebSite", name: NAME, url: SITE + t("/", "/en/"), inLanguage: LANG },
    { "@context": "https://schema.org", "@type": "Organization", name: NAME, url: SITE + "/", logo: SITE + "/og.png", ...(FACEBOOK ? { sameAs: [FACEBOOK] } : {}), ...(CONTACT_EMAIL ? { email: CONTACT_EMAIL } : {}) }] }));
  write("international/index.html", listPage({ pathname: "/international/", title: t(`Emplois et bourses à l'international (${MOIS_MAJ()})`, `International jobs and scholarships (${MOIS_MAJ()})`), h1: t(`Emplois, stages et bourses <em>à l'international</em>`, `International <em>jobs, internships and scholarships</em>`), lede: t(`${intl.length} offres ouvertes aux candidats de toutes nationalités, y compris du Togo et de toute l'Afrique francophone : postes internationaux des Nations Unies et des ONG, missions dans d'autres pays, bourses d'études à l'étranger. Les postes réservés aux nationaux d'un autre pays et les recrutements locaux sont exclus. Vérifiez toujours les conditions de nationalité sur la fiche officielle.`, `${intl.length} offers open to candidates of all nationalities, including from Togo and all of Africa: international UN and NGO positions, assignments in other countries and scholarships abroad. Positions reserved for nationals of another country and local hires are excluded. Always check nationality requirements on the official posting.`), items: intl, all, showTabs: true, extraLd: [breadcrumbLd([[t("Accueil", "Home"), "/"], ["International", "/international/"]])] }));

  // ─── Travailler à l'étranger ───
  const progCard = (g) => `<div class="prog"><h3>${esc(PT(g, "nom"))}</h3><p class="pub">${t("Pour qui", "Who it is for")} : ${esc(PT(g, "public"))}</p><ul>${PT(g, "points").map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p><a class="btn primary" href="${esc(g.lien)}" target="_blank" rel="noopener">${t("Site officiel", "Official website")}</a></p></div>`;
  const abroadWarn = `<p class="notice">${t("Ces programmes sont gratuits ou à frais officiels fixés par l'État. Méfiez-vous des agences qui « garantissent » un visa ou un emploi contre paiement. Les conditions changent souvent : vérifiez-les toujours sur le site officiel.", "These programmes are free or charge only official government fees. Beware of agencies that \"guarantee\" a visa or a job for money. Conditions change often: always check them on the official website.")}</p>`;
  const etrFaq = LANG === "en" ? [
    ["Do I need an agency to work abroad?", "No. All the programmes listed here are applied for directly on government websites or through the official visa centre. An agency cannot speed up a decision or guarantee a visa."],
    ["Can I leave without a university degree?", "Yes, for some programmes. Several countries recruit for skilled trades in shortage (construction, transport, care, hospitality). Proven work experience and the language level often matter as much as the diploma."],
    ["How long does the process take?", "Usually several months, sometimes more than a year, depending on the programme, the language test dates and the time needed to recognise your diplomas. Start preparing early."],
    ["Which language should I learn?", "French is enough for Quebec, France, Belgium, Luxembourg and the francophone programmes of Canada. English is needed for the United Kingdom and most of Canada; German is often required in Germany."],
  ] : [
    ["Faut-il passer par une agence pour partir travailler à l'étranger ?", "Non. Tous les programmes présentés ici se demandent directement sur les sites des gouvernements ou auprès du centre de visas officiel. Une agence ne peut ni accélérer la décision ni garantir un visa."],
    ["Peut-on partir sans diplôme universitaire ?", "Oui, pour certains programmes. Plusieurs pays recrutent dans des métiers manuels en pénurie (bâtiment, transport, soins, hôtellerie-restauration). L'expérience prouvée et le niveau de langue comptent souvent autant que le diplôme."],
    ["Combien de temps dure la procédure ?", "En général plusieurs mois, parfois plus d'un an, selon le programme, les dates des tests de langue et le délai de reconnaissance des diplômes. Il vaut mieux commencer à se préparer tôt."],
    ["Quelle langue faut-il maîtriser ?", "Le français suffit pour le Québec, la France, la Belgique, le Luxembourg et les programmes francophones du Canada. L'anglais est nécessaire pour le Royaume-Uni et une grande partie du Canada ; l'allemand est souvent demandé en Allemagne."],
  ];
  if (PROG.length) {
    write("etranger/index.html", layout({ title: t(`Travailler à l'étranger : offres et visas (${MOIS_MAJ()})`, `Work abroad: jobs and visas (${MOIS_MAJ()})`), description: t("Programmes officiels de recrutement international et offres d'emploi ouvertes aux candidats d'Afrique : Canada, Québec, Allemagne, Luxembourg, France, Belgique, Royaume-Uni, Portugal, avec les liens vers les sites gouvernementaux.", "Official international recruitment programmes and job offers open to candidates from Africa: Canada, Quebec, Germany, Luxembourg, France, Belgium, UK, Portugal, with links to government websites."), pathname: "/etranger/",
      jsonld: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Travailler à l'étranger", "Work abroad"), "/etranger/"]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: etrFaq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }],
      body: `<section class="hero"><div class="wrap"><h1>${t("Travailler <em>à l'étranger</em>", "Work <em>abroad</em>")}</h1><p class="lede">${t("Plusieurs pays recrutent officiellement des travailleurs qualifiés d'Afrique francophone. Voici leurs programmes, expliqués simplement, avec le lien vers le site du gouvernement.", "Several countries officially recruit skilled workers from Africa. Here are their programmes, explained simply, with links to the government websites.")}</p></div></section>${countryBar("/etranger/")}<main class="wrap layout"><div><article class="page"><h2>${t("Choisissez une destination", "Choose a destination")}</h2><div class="dest-grid">${PROG.map((p) => `<a href="/etranger/${p.slug}/"><span class="flag">${p.drapeau}</span><b>${esc(PT(p, "nom"))}</b><br><span style="color:var(--muted)">${p.programmes.length} ${t("programme", "programme")}${p.programmes.length > 1 ? "s" : ""}</span></a>`).join("")}</div>${abroadWarn}<h2>${t("Préparer son dossier", "Preparing your application")}</h2><ul>${t("<li>Un CV au format du pays visé (souvent 2 pages, sans photo au Canada).</li><li>Des diplômes traduits et, selon le pays, une reconnaissance officielle de vos qualifications.</li><li>Un test de langue reconnu (français ou anglais, parfois allemand).</li>", "<li>A CV in the format of the target country (often 2 pages, no photo in Canada).</li><li>Translated diplomas and, depending on the country, official recognition of your qualifications.</li><li>A recognised language test (French or English, sometimes German).</li>")}</ul><p>${t(`Préparez votre CV avec notre <a href="/outil-cv/">outil CV</a> et consultez les <a href="/international/">offres d'emploi à l'international</a>.`, `Prepare your CV with our <a href="/outil-cv/">CV tool</a> and browse <a href="/international/">international job offers</a>.`)}</p>${LANG === "en" ? `<h2>Leaving legally, step by step</h2><ol><li><b>Choose the right programme.</b> Compare the destinations above according to your trade, age, diploma and languages.</li><li><b>Read the conditions on the official website.</b> Diploma, years of experience, language level and sometimes proof of funds: each programme has its own rules, and they change.</li><li><b>Take a recognised language test.</b> TEF or TCF for French, IELTS for English, Goethe or telc for German. Check which test the country accepts before paying.</li><li><b>Get your diplomas recognised.</b> Canada asks for an Educational Credential Assessment (ECA) for Express Entry; Germany requires recognition of qualifications for many occupations.</li><li><b>Look for an employer on public job sites.</b> Job Bank in Canada, EURES in Europe, Make it in Germany: these portals publish real offers for free.</li><li><b>Submit the visa or permit application yourself</b>, online or at the official visa centre, and keep a copy of every document.</li></ol><h2>How much does it cost?</h2><p>The only normal costs are official fees: language test, certified translations, diploma assessment, visa fees and biometrics. Their amounts are published on government websites. A genuine employer never asks you for money to hire you; in Canada, for example, employers are not allowed to charge workers the Labour Market Impact Assessment (LMIA) fees.</p><h2>The most common scams</h2><ul><li>An "agency" that guarantees a visa or a contract for a fee.</li><li>"Processing fees" to send by mobile money or money transfer to a recruiter.</li><li>An offer sent from a Gmail or Yahoo address, with no verifiable company.</li><li>A contract signed without an interview, with a salary far above the market.</li></ul><h2>Frequently asked questions</h2>${etrFaq.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join("")}` : `<h2>Partir légalement, étape par étape</h2><ol><li><b>Choisir le bon programme.</b> Comparez les destinations ci-dessus selon votre métier, votre âge, votre diplôme et vos langues.</li><li><b>Lire les conditions sur le site officiel.</b> Diplôme, années d'expérience, niveau de langue et parfois preuve de fonds : chaque programme a ses règles, et elles changent.</li><li><b>Passer un test de langue reconnu.</b> TEF ou TCF pour le français, IELTS pour l'anglais, Goethe ou telc pour l'allemand. Vérifiez quel test le pays accepte avant de payer l'inscription.</li><li><b>Faire reconnaître vos diplômes.</b> Le Canada demande une évaluation des diplômes d'études (EDE) pour Entrée express ; l'Allemagne exige une reconnaissance des qualifications pour de nombreux métiers.</li><li><b>Chercher un employeur sur les sites publics.</b> Guichet-Emplois au Canada, EURES en Europe, Make it in Germany en Allemagne : ces portails publient de vraies offres, gratuitement.</li><li><b>Déposer vous-même la demande de visa ou de permis</b>, en ligne ou au centre de visas officiel, et garder une copie de chaque document envoyé.</li></ol><h2>Combien ça coûte ?</h2><p>Les seuls frais normaux sont des frais officiels : test de langue, traductions certifiées, évaluation des diplômes, frais de visa et données biométriques. Leurs montants sont publiés sur les sites des gouvernements. Un employeur sérieux ne vous demande jamais d'argent pour vous embaucher ; au Canada, par exemple, il est interdit à l'employeur de faire payer au travailleur les frais de l'étude d'impact sur le marché du travail (EIMT).</p><h2>Les arnaques les plus courantes</h2><ul><li>Une « agence » qui garantit un visa ou un contrat contre paiement.</li><li>Des « frais de dossier » à envoyer par mobile money ou transfert d'argent à un recruteur.</li><li>Une offre envoyée depuis une adresse Gmail ou Yahoo, sans entreprise vérifiable.</li><li>Un contrat signé sans entretien, avec un salaire très au-dessus du marché.</li></ul><p>Pour reconnaître ces pièges, lisez notre guide <a href="/guides/eviter-arnaques-bourses-emplois/">éviter les arnaques aux bourses et aux emplois</a>, ainsi que nos guides pratiques pour <a href="/guides/travailler-canada-depuis-afrique/">travailler au Canada depuis l'Afrique</a> et pour <a href="/guides/travailler-allemagne-carte-opportunite/">obtenir la carte d'opportunité en Allemagne</a>.</p><h2>Questions fréquentes</h2>${etrFaq.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join("")}`}</article></div>${sideBar(open)}</main>` }));
    for (const p of PROG) {
      const de = PT(p, "de");
      const jobs = open.filter((o) => p.slug === "quebec" ? countryOf(o) === "Canada" && /\bQC\)/.test(o.pays) : (p.match || []).includes(countryOf(o)));
      write(`etranger/${p.slug}/index.html`, layout({ title: t(`Travailler ${de} : offres et programmes (${MOIS_MAJ()})`, `Work ${de}: jobs and programmes (${MOIS_MAJ()})`), description: `${PT(p, "intro")} ${t("Conditions principales et lien vers le site officiel.", "Main conditions and link to the official website.")}`.slice(0, 300), pathname: `/etranger/${p.slug}/`, ogType: "article",
        jsonld: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Travailler à l'étranger", "Work abroad"), "/etranger/"], [PT(p, "nom"), `/etranger/${p.slug}/`]])],
        body: `<section class="hero"><div class="wrap"><h1>${p.drapeau} ${t("Travailler", "Work")} <em>${esc(de)}</em></h1><p class="lede">${esc(PT(p, "intro"))}</p></div></section>${countryBar(`/etranger/${p.slug}/`)}<main class="wrap layout"><div><nav class="crumbs"><a href="/">${t("Accueil", "Home")}</a> › <a href="/etranger/">${t("Travailler à l'étranger", "Work abroad")}</a> › ${esc(PT(p, "nom"))}</nav>${jobs.length ? `<h2 style="font-family:var(--display);margin:18px 0 10px">💼 ${t(`Offres d'emploi ${de} ouvertes aux candidats de l'étranger`, `Jobs ${de} open to applicants from abroad`)} (${jobs.length})</h2><div class="list">${jobs.map((o) => offerCard(o, "h3")).join("")}</div>` : ""}
<h2 style="font-family:var(--display);margin:22px 0 10px">📋 ${t("Programmes officiels d'immigration", "Official immigration programmes")}</h2>${p.programmes.map(progCard).join("")}
${p.portails ? `<h2 style="font-family:var(--display);margin:22px 0 10px">🔎 ${t(`Où trouver d'autres offres officielles ${de}`, `Where to find more official job offers ${de}`)}</h2>${p.portails.map((x) => `<div class="prog" style="border-left-color:var(--brand)"><h3>${esc(PT(x, "nom"))}</h3><p class="pub">${esc(PT(x, "note"))}</p><p><a class="btn ghost" href="${esc(x.lien)}" target="_blank" rel="noopener">${t("Ouvrir le portail officiel", "Open the official portal")}</a></p></div>`).join("")}` : ""}${abroadWarn}<p>${t(`Voir aussi les <a href="/international/">offres d'emploi ouvertes à toutes les nationalités</a> et préparez un CV adapté avec notre <a href="/outil-cv/">outil CV</a>.`, `See also <a href="/international/">jobs open to all nationalities</a> and prepare a tailored CV with our <a href="/outil-cv/">CV tool</a>.`)}</p></div>${sideBar(open)}</main>` }));
    }
  }

  // ─── Emplois avec visa parrainé ───
  // Offres relayées depuis des API publiques : jamais de page propre ni de données JobPosting (conditions Himalayas),
  // lien visible vers la source, bouton « Postuler » = lien de candidature fourni par la source.
  {
    const VREG = [["uk", "🇬🇧", "Royaume-Uni", "United Kingdom"], ["usa", "🇺🇸", "États-Unis", "United States"], ["canada", "🇨🇦", "Canada", "Canada"], ["europe", "🇪🇺", "Europe", "Europe"], ["oceanie", "🇦🇺", "Australie et Nouvelle-Zélande", "Australia and New Zealand"], ["golfe", "🌙", "Pays du Golfe", "Gulf countries"], ["monde", "🌐", "Télétravail, monde entier", "Remote, worldwide"], ["autres", "🌍", "Autres pays", "Other countries"]];
    const SRC = { reed: ["Reed", "https://www.reed.co.uk/"], himalayas: ["Himalayas", "https://himalayas.app/"], jobicy: ["Jobicy", "https://jobicy.com/"], adzuna: ["Adzuna", "https://www.adzuna.co.uk/"], arbeitnow: ["Arbeitnow", "https://www.arbeitnow.com/"] };
    const ADZ_DOM = { gb: "co.uk", us: "com", ca: "ca", au: "com.au", nz: "co.nz", de: "de", nl: "nl", at: "at", be: "be", fr: "fr", ch: "ch", pl: "pl", sg: "sg" };
    const nf = (x) => new Intl.NumberFormat(LANG === "en" ? "en-US" : "fr-FR", { maximumFractionDigits: 0 }).format(x).replace(/\u202f/g, "\u00a0");
    const PER = { annual: t("par an", "per year"), year: t("par an", "per year"), yearly: t("par an", "per year"), monthly: t("par mois", "per month"), month: t("par mois", "per month"), hourly: t("de l'heure", "per hour"), hour: t("de l'heure", "per hour"), weekly: t("par semaine", "per week"), daily: t("par jour", "per day") };
    const salTxt = (s) => { if (!s) return ""; const r = s.min === s.max ? nf(s.min) : `${nf(s.min)} – ${nf(s.max)}`; const f = s.fcfa_mois_min === s.fcfa_mois_max ? nf(s.fcfa_mois_min) : `${nf(s.fcfa_mois_min)} – ${nf(s.fcfa_mois_max)}`; return `${r} ${esc(s.devise)} ${PER[s.periode] || ""}<span class="fcfa">≈ ${f} FCFA ${t("par mois", "per month")}</span>`; };
    const regLabel = (k) => { const r = VREG.find((x) => x[0] === k) || VREG[7]; return `${r[1]} ${t(r[2], r[3])}`; };
    const srcLink = (o) => {
      if (o.source === "adzuna") return `<a class="adz" href="https://www.adzuna.${ADZ_DOM[o.source_pays] || "co.uk"}/" target="_blank" rel="noopener" title="Jobs by Adzuna">Jobs by Adzuna</a>`;
      const [nom] = SRC[o.source] || [o.source];
      return `${t("Annonce relayée par", "Listing via")} <a href="${esc(o.page_source)}" target="_blank" rel="noopener">${esc(nom)}</a>`;
    };
    const vcard = (o) => `<article class="card vcard" data-type="${esc(o.region)}" data-text="${esc([o.titre, o.entreprise, o.lieu, o.pays, regLabel(o.region)].join(" ").toLowerCase())}">
<div class="chips"><span class="chip emploi">${regLabel(o.region)}</span>${o.teletravail ? `<span class="chip full">${t("Télétravail possible", "Remote")}</span>` : ""}<span class="chip new">${t("Visa parrainé selon l'annonce", "Visa sponsorship per the listing")}</span>${o.sponsor_agree ? `<span class="chip emploi" title="${t("Nom trouvé dans le registre officiel des employeurs agréés du Home Office", "Name found in the Home Office register of licensed sponsors")}">✓ ${t("Employeur agréé par le Home Office", "Home Office licensed sponsor")}</span>` : ""}</div>
<h3>${esc(o.titre)}</h3>
<div class="meta"><span>${t("Employeur", "Employer")} : <b>${esc(o.entreprise || t("non précisé", "not specified"))}</b></span><span>${t("Lieu", "Location")} : <b>${esc(o.pays && o.lieu && o.lieu !== o.pays && !/^[A-Z]{1,2}\d/.test(o.lieu) && o.lieu.length < 40 ? `${o.lieu}, ${o.pays}` : o.pays || o.lieu || "")}</b></span>${o.contrat ? `<span>${t("Contrat", "Contract")} : <b>${esc(o.contrat)}</b></span>` : ""}</div>
${o.salaire ? `<div class="meta"><span>${t("Salaire annoncé", "Advertised salary")} : <b>${salTxt(o.salaire)}</b></span></div>` : ""}
<div class="foot"><span class="src">${srcLink(o)} · ${t("publiée le", "posted")} ${fmt(o.publie)}</span><a class="btn primary" href="${esc(o.postuler)}" target="_blank" rel="nofollow noopener">${t("Lire l'annonce et postuler", "Read and apply")}</a></div>
</article>`;
    const vlist = [...VISA_OPEN].sort((a, b) => (b.publie || "").localeCompare(a.publie || ""));
    const regs = VREG.filter(([k]) => vlist.some((o) => o.region === k));
    // Offres du Guichet-Emplois du Canada déjà publiées sur le site (employeurs qui acceptent les candidats sans permis canadien)
    const caJobs = open.filter((o) => countryOf(o) === "Canada" && /guichetemplois|jobbank/.test(o.lien || "")).slice(0, 12);
    const GUIDES_VISA = [
      ["visa-skilled-worker-royaume-uni", "🇬🇧", t("Royaume-Uni : le visa Skilled Worker", "United Kingdom: the Skilled Worker visa")],
      ["eimt-canada-offre-emploi-visa", "🇨🇦", t("Canada : l'EIMT et le permis de travail", "Canada: LMIA and work permit")],
      ["carte-bleue-europeenne-travailler-europe", "🇪🇺", t("Europe : la carte bleue européenne", "Europe: the EU Blue Card")],
      ["visa-travail-golfe-emirats-qatar-arabie", "🌙", t("Golfe : visas de travail aux Émirats, au Qatar et en Arabie saoudite", "Gulf: work visas in the UAE, Qatar and Saudi Arabia")],
    ].filter(([g]) => articles.some((a) => a.slug === g));
    const visaFaq = [
      [t("Qu'est-ce qu'un emploi avec visa parrainé ?", "What is a visa-sponsored job?"), t("C'est un poste dont l'employeur accepte de faire les démarches pour que vous obteniez un visa de travail : au Royaume-Uni, il vous délivre un certificat de parrainage ; au Canada, il demande une EIMT ; en Europe, il signe le contrat qui ouvre droit à la carte bleue ou à un autre titre de séjour. Sans cet engagement de l'employeur, la plupart de ces visas sont impossibles à obtenir.", "It is a job where the employer agrees to handle the steps so you can get a work visa: in the UK it issues a certificate of sponsorship; in Canada it applies for an LMIA; in Europe it signs the contract that makes you eligible for the Blue Card or another permit. Without that commitment from the employer, most of these visas cannot be obtained.")],
      [t("Faut-il payer quelque chose à l'employeur ?", "Do I have to pay the employer?"), t("Non. Un vrai employeur ne vous demande jamais d'argent pour le visa, le contrat ou un « dossier ». Les seuls frais normaux sont les frais officiels du visa, payés directement à l'administration du pays, et dans plusieurs pays c'est même l'employeur qui doit les payer.", "No. A genuine employer never asks you for money for the visa, the contract or a \"file\". The only normal costs are official visa fees paid directly to the government, and in several countries the employer must pay them.")],
      [t("Ces offres sont-elles vérifiées ?", "Are these offers checked?"), t("Elles sont collectées chaque matin sur des plateformes d'emploi reconnues, et nous gardons seulement celles dont le texte annonce un parrainage de visa sans le contredire ailleurs. Nous ne contrôlons pas chaque annonce à la main : lisez toujours l'annonce complète sur le site de l'employeur et vérifiez que le parrainage y est bien écrit avant de postuler.", "They are collected every morning from recognised job platforms, and we keep only those whose text offers visa sponsorship without contradicting it elsewhere. We do not check every listing by hand: always read the full listing on the employer's site and make sure sponsorship is clearly stated before you apply.")],
      [t("Pourquoi le salaire est-il affiché en FCFA ?", "Why is the salary shown in CFA francs?"), t(`Pour vous aider à comparer. Le montant d'origine est converti en francs CFA par mois avec le taux de change du ${VISA.taux_date && VISA.taux_date !== "secours" ? fmt(VISA.taux_date) : "jour"} (1 euro = 655,957 FCFA). Le coût de la vie est beaucoup plus élevé à l'étranger : comparez aussi le loyer, les transports et les impôts du pays.`, `To help you compare. The original amount is converted into CFA francs per month at the exchange rate of ${VISA.taux_date && VISA.taux_date !== "secours" ? fmt(VISA.taux_date) : "the day"} (1 euro = 655.957 CFA francs). The cost of living is much higher abroad: also compare rent, transport and taxes.`)],
    ];
    const alertBox = `<div class="visa-alert" role="note"><span class="ico" aria-hidden="true">⚠️</span><div><h2>${t("Un vrai employeur ne vous demande jamais d'argent pour le visa.", "A genuine employer never asks you for money for a visa.")}</h2>${t("<ul><li>Aucun recruteur, aucune agence ne peut « garantir » un visa : seule l'administration du pays décide.</li><li>Ne payez jamais de « frais de dossier », de « réservation de billet » ou d'« assurance » par Mobile Money ou transfert d'argent.</li><li>Les frais officiels se paient directement au gouvernement, sur son site ou au centre de visas.</li><li>Une offre envoyée par WhatsApp ou depuis une adresse Gmail, sans entretien, est presque toujours une arnaque.</li></ul>", "<ul><li>No recruiter or agency can \"guarantee\" a visa: only the country's government decides.</li><li>Never pay \"processing fees\", \"ticket booking\" or \"insurance\" by mobile money or money transfer.</li><li>Official fees are paid directly to the government, on its website or at the visa centre.</li><li>An offer sent on WhatsApp or from a Gmail address, without an interview, is almost always a scam.</li></ul>")}<p style="margin:8px 0 0"><a href="/guides/eviter-arnaques-bourses-emplois/">${t("Les signes d'une fausse offre", "Signs of a fake offer (in French)")}</a></p></div></div>`;
    const body = `<section class="hero"><div class="wrap"><h1>${t("Emplois avec <em>visa parrainé</em>", "Jobs with <em>visa sponsorship</em>")}</h1><p class="lede">${t("Des employeurs du Royaume-Uni, des États-Unis, du Canada, d'Europe, d'Australie et du Golfe qui annoncent un parrainage de visa. Mises à jour chaque matin, avec le salaire converti en francs CFA et le lien vers l'annonce d'origine.", "Employers in the UK, the US, Canada, Europe, Australia and the Gulf that offer visa sponsorship. Updated every morning, with the salary converted into CFA francs and a link to the original listing.")}</p>${VISA.maj ? `<div class="stats"><div><b>${fmt(VISA.maj)}</b>${t("dernière mise à jour", "last update")}</div></div>` : ""}</div></section>
${countryBar("/emplois-avec-visa/")}
<div class="tools"><div class="wrap">${regs.length > 1 ? `<div role="group" aria-label="${t("Destination", "Destination")}" style="display:flex;gap:6px;flex-wrap:wrap"><button class="tab" type="button" data-t="tout" aria-pressed="true">${t("Toutes", "All")}</button>${regs.map(([k, f, fr, en]) => `<button class="tab" type="button" data-t="${k}" aria-pressed="false">${f} ${t(fr, en)}</button>`).join("")}</div>` : ""}<input type="search" id="q" placeholder="${t("Rechercher : métier, pays, employeur…", "Search: job, country, employer…")}" aria-label="${t("Rechercher une offre avec visa", "Search visa jobs")}"></div></div>
<main class="wrap layout"><section aria-label="${t("Offres avec visa", "Visa jobs")}">
${alertBox}
<p class="notice">${t("Ces annonces viennent de plateformes d'emploi internationales et ne sont pas rédigées par notre équipe. Le parrainage du visa est celui que l'employeur annonce : relisez l'annonce complète sur son site avant de postuler, car les conditions peuvent changer.", "These listings come from international job platforms and are not written by our team. Visa sponsorship is what the employer states: read the full listing on its site before applying, as conditions can change.")}</p>
<div class="list">
${vlist.map((o, i) => vcard(o) + (i === 5 ? promoCV("cand") : "")).join("\n")}
</div><p class="empty" id="empty" ${vlist.length ? "hidden" : ""}>${vlist.length ? t("Aucune offre ne correspond. Essayez un autre mot-clé.", "No matching offer. Try another keyword.") : t("Pas de nouvelle offre avec visa ce matin. Revenez demain, ou consultez les programmes officiels ci-dessous.", "No new visa job this morning. Come back tomorrow, or see the official programmes below.")}</p>
${caJobs.length ? `<section class="page" style="margin-top:28px"><h2>🇨🇦 ${t("Canada : offres du Guichet-Emplois ouvertes aux candidats de l'étranger", "Canada: Job Bank offers open to candidates abroad")}</h2><p>${t("Ces employeurs canadiens acceptent les candidats sans permis de travail canadien. S'ils vous retiennent, ils doivent en général obtenir une EIMT avant votre demande de permis.", "These Canadian employers accept candidates without a Canadian work permit. If they hire you, they usually need an LMIA before you apply for a work permit.")}</p><div class="list">${caJobs.map((o) => offerCard(o, "h3")).join("\n")}</div></section>` : ""}
${GUIDES_VISA.length ? `<section class="page" style="margin-top:28px"><h2>📘 ${t("Nos guides pour obtenir un visa de travail", "Our guides to getting a work visa (in French)")}</h2><div class="guide-grid">${GUIDES_VISA.map(([g, f, titre]) => { const a = articles.find((x) => x.slug === g); return `<a href="/guides/${g}/"><span aria-hidden="true">${f}</span><b>${esc(titre)}</b><span>${esc(a.resume)}</span></a>`; }).join("")}</div><p>${t(`Voir aussi : <a href="/guides/travailler-canada-depuis-afrique/">travailler au Canada depuis l'Afrique</a>, <a href="/guides/travailler-allemagne-carte-opportunite/">la carte d'opportunité en Allemagne</a> et les <a href="/etranger/">programmes officiels de recrutement par pays</a>.`, `See also the <a href="/etranger/">official recruitment programmes by country</a>.`)}</p></section>` : ""}
<section class="page" style="margin-top:28px"><h2>${t("Comment postuler à un emploi avec visa depuis l'Afrique", "How to apply for a visa-sponsored job from Africa")}</h2>${t("<ol><li><b>Vérifiez que le poste correspond à votre profil.</b> Les employeurs qui parrainent un visa recrutent surtout des profils qualifiés et expérimentés : santé, ingénierie, informatique, finance, métiers techniques.</li><li><b>Lisez la phrase sur le visa dans l'annonce d'origine.</b> « Visa sponsorship available » ou « we can sponsor » est un bon signe ; « must have the right to work » veut dire que le parrainage n'est pas proposé.</li><li><b>Adaptez votre CV au pays visé</b> : en anglais pour le Royaume-Uni, les États-Unis, le Canada anglophone et le Golfe, souvent sur deux pages et sans photo.</li><li><b>Préparez votre test de langue</b> (IELTS, TEF, TCF, Goethe…) : plusieurs visas exigent un niveau minimum.</li><li><b>Postulez uniquement par le lien de l'employeur</b>, jamais par un intermédiaire qui vous écrit sur WhatsApp.</li></ol>", "<ol><li><b>Check that the job matches your profile.</b> Employers that sponsor visas mostly hire qualified, experienced people: health, engineering, IT, finance, technical trades.</li><li><b>Read the visa sentence in the original listing.</b> \"Visa sponsorship available\" or \"we can sponsor\" is a good sign; \"must have the right to work\" means sponsorship is not offered.</li><li><b>Tailor your CV to the target country</b>: in English for the UK, the US, English-speaking Canada and the Gulf, often two pages and without a photo.</li><li><b>Prepare your language test</b> (IELTS, TEF, TCF, Goethe…): several visas require a minimum level.</li><li><b>Apply only through the employer's link</b>, never through an intermediary who contacts you on WhatsApp.</li></ol>")}<p>${t(`Préparez un CV en anglais adapté à chaque annonce avec notre <a href="/outil-cv/">outil CV</a>.`, `Prepare an English CV tailored to each listing with our <a href="/outil-cv/">CV tool</a>.`)}</p>
<h2>${t("Questions fréquentes", "Frequently asked questions")}</h2>${visaFaq.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join("")}
<p class="crumbs">${t("Sources des offres : ", "Listing sources: ")}${[...new Set(vlist.map((o) => o.source))].map((k) => k === "adzuna" ? `<a class="adz" href="https://www.adzuna.co.uk/" target="_blank" rel="noopener">Jobs by Adzuna</a>` : `<a href="${SRC[k] ? SRC[k][1] : "#"}" target="_blank" rel="noopener">${esc(SRC[k] ? SRC[k][0] : k)}</a>`).join(", ") || "—"}${caJobs.length ? `, ${t("Guichet-Emplois du gouvernement du Canada", "Government of Canada Job Bank")}` : ""}.${VISA.registre_date ? ` ${t(`La mention « Employeur agréé par le Home Office » vient du registre officiel des employeurs agréés du Royaume-Uni (version du ${fmt(VISA.registre_date)}) : elle confirme la licence de l'employeur, pas que ce poste sera parrainé. Contient des informations du secteur public publiées sous la licence Open Government v3.0.`, `The \"Home Office licensed sponsor\" mention comes from the official UK register of licensed sponsors (version of ${fmt(VISA.registre_date)}): it confirms the employer's licence, not that this job will be sponsored. Contains public sector information licensed under the Open Government Licence v3.0.`)}` : ""}</p></section>
</section>${sideBar(open)}</main>${filterScript}`;
    write("emplois-avec-visa/index.html", layout({ title: t(`Emplois avec visa parrainé à l'étranger (${MOIS_MAJ()})`, `Visa-sponsored jobs abroad (${MOIS_MAJ()})`), description: t("Offres d'emploi avec parrainage de visa au Royaume-Uni, aux États-Unis, au Canada, en Europe et dans le Golfe, salaires convertis en FCFA, guides visa et conseils pour éviter les arnaques.", "Jobs with visa sponsorship in the UK, the US, Canada, Europe and the Gulf, salaries converted into CFA francs, visa guides and tips to avoid scams."), pathname: "/emplois-avec-visa/",
      jsonld: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Emplois avec visa", "Visa jobs"), "/emplois-avec-visa/"]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: visaFaq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }],
      body }));
  }

  // ─── Outil CV ───
  write("outil-cv/index.html", layout({ title: t("Outil CV avec IA : CV et lettre de motivation", "AI CV tool: CV and cover letter"), description: t("Créez un CV et une lettre de motivation adaptés à chaque offre, simulez un entretien, ou classez automatiquement les candidatures reçues : ResumeAI Pro, 3 essais gratuits par jour.", "Create a CV and cover letter tailored to each offer, practise interviews, or automatically rank the applications you receive: ResumeAI Pro, 3 free tries per day."), pathname: "/outil-cv/",
    jsonld: [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "ResumeAI Pro", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: RESUMEAI_URL, inLanguage: LANG, offers: { "@type": "Offer", price: "0", priceCurrency: "XOF", description: t("3 actions IA gratuites par jour ; Pass payant pour un usage intensif.", "3 free AI actions per day; paid Pass for heavy use.") } }],
    body: `<section class="hero"><div class="wrap"><h1>${t("Un CV qui passe les filtres, <em>des recrutements plus rapides</em>", "A CV that gets through the filters, <em>faster hiring</em>")}</h1><p class="lede">${t("ResumeAI Pro utilise l'intelligence artificielle pour aider les candidats à postuler mieux, et les recruteurs à trier plus vite. 3 actions gratuites par jour, sans inscription.", "ResumeAI Pro uses artificial intelligence to help candidates apply better and recruiters sort faster. 3 free actions per day, no sign-up.")}</p><p><a class="btn" style="background:#F2B734;color:#1b1200" href="${RESUMEAI_URL}" target="_blank" rel="noopener">${t("Ouvrir ResumeAI Pro", "Open ResumeAI Pro")}</a></p></div></section>
<main class="wrap" style="padding-block:24px 50px"><div class="cv-hero">
<div class="cv-box cand"><h2>📄 ${t("Pour les demandeurs d'emploi", "For job seekers")}</h2><ul>${t(`<li><b>Importez votre CV</b> : l'outil le lit et le remet en forme proprement.</li>
<li><b>Analyse d'une offre</b> : collez le lien ou le texte d'une annonce, l'outil repère les compétences et mots-clés demandés.</li>
<li><b>Résumé et expériences améliorés</b> pour coller à l'offre et passer les logiciels de tri (ATS).</li>
<li><b>Lettre de motivation</b> rédigée pour l'offre visée.</li>
<li><b>Simulation d'entretien</b> avec les questions probables.</li>
<li><b>Traduction du CV</b> pour les candidatures à l'international.</li>`, `<li><b>Import your CV</b>: the tool reads it and formats it cleanly.</li>
<li><b>Job analysis</b>: paste a job link or text and the tool spots the required skills and keywords.</li>
<li><b>Improved summary and experience</b> to match the offer and pass applicant tracking systems (ATS).</li>
<li><b>Cover letter</b> written for the target job.</li>
<li><b>Interview practice</b> with likely questions.</li>
<li><b>CV translation</b> for international applications.</li>`)}</ul><p><a class="btn primary" href="${RESUMEAI_URL}" target="_blank" rel="noopener">${t("Créer mon CV", "Create my CV")}</a></p></div>
<div class="cv-box rh"><h2>👔 ${t("Pour les recruteurs et services RH", "For recruiters and HR teams")}</h2><ul>${t(`<li><b>Analyse de la fiche de poste</b> : compétences clés et critères extraits automatiquement.</li>
<li><b>Classement des candidatures</b> : chaque CV reçoit un score de correspondance avec le poste et une recommandation.</li>
<li><b>Gain de temps</b> sur la présélection quand vous recevez des dizaines de dossiers.</li>
<li>Gardez la décision finale : l'outil vous aide à trier, il ne remplace pas l'entretien.</li>`, `<li><b>Job description analysis</b>: key skills and criteria extracted automatically.</li>
<li><b>Candidate ranking</b>: each CV gets a match score against the role and a recommendation.</li>
<li><b>Time saved</b> on screening when you receive dozens of applications.</li>
<li>You keep the final decision: the tool helps you sort, it does not replace the interview.</li>`)}</ul><p><a class="btn primary" href="${RESUMEAI_URL}" target="_blank" rel="noopener">${t("Essayer pour mon recrutement", "Try it for my hiring")}</a></p></div>
</div>
${promoCV("rh")}
<article class="page" style="max-width:none">${t(`<h2>Pour les RH : à quoi sert l'outil au quotidien ?</h2><ul><li><b>ONG et projets</b> : une annonce de chargé de suivi-évaluation reçoit souvent plus de cent dossiers ; l'outil propose un premier classement selon les critères de la fiche de poste.</li><li><b>Cabinets de recrutement</b> : préparez en quelques minutes une liste courte argumentée pour votre client.</li><li><b>PME et commerces</b> : sans service RH, vous comparez rapidement les candidatures reçues par e-mail ou WhatsApp.</li><li><b>Équité</b> : les mêmes critères sont appliqués à tous les CV ; vous restez responsable de la décision et de l'entretien.</li></ul><p>Un <b>Pass Recruteur</b> est proposé dans l'application pour trier de nombreuses candidatures.</p>`, `<h2>For HR: what is the tool used for day to day?</h2><ul><li><b>NGOs and projects</b>: a monitoring and evaluation job ad often receives over a hundred applications; the tool proposes a first ranking based on the job description's criteria.</li><li><b>Recruitment agencies</b>: prepare a reasoned shortlist for your client in minutes.</li><li><b>Small businesses</b>: without an HR department, quickly compare applications received by e-mail or WhatsApp.</li><li><b>Fairness</b>: the same criteria are applied to every CV; you remain responsible for the decision and the interview.</li></ul><p>A <b>Recruiter Pass</b> is available in the app for sorting large numbers of applications.</p>`)}</article>
<article class="page" style="max-width:none">${t(`<h2>Tarifs</h2><p>3 actions IA gratuites par jour. Pour un usage intensif (candidat très actif, cabinet de recrutement, ONG, entreprise), un Pass à petit prix est disponible directement dans l'application.</p><h2>Honnêteté et confidentialité</h2><p>L'outil n'invente pas d'expériences : il reformule ce que vous avez réellement fait. Les recruteurs restent responsables de leurs décisions et doivent traiter les candidats de façon équitable.</p><h2>Comment l'utiliser pour une offre précise</h2><p>Ouvrez une offre sur Opportunité d'Emplois, copiez la description du poste, puis collez-la dans l'outil avec votre CV. Il repère les compétences demandées, propose de mettre en avant vos expériences les plus proches et rédige une lettre de motivation adaptée à l'organisme. Relisez toujours le résultat et corrigez-le avec vos propres mots avant de l'envoyer.</p>`, `<h2>Pricing</h2><p>3 free AI actions per day. For heavy use (very active candidate, recruitment agency, NGO, company), a low-cost Pass is available directly in the app.</p><h2>Honesty and privacy</h2><p>The tool does not invent experience: it rewords what you have actually done. Recruiters remain responsible for their decisions and must treat candidates fairly.</p><h2>How to use it for a specific offer</h2><p>Open an offer on Opportunité d'Emplois, copy the job description, then paste it into the tool with your CV. It spots the skills required, suggests which of your experiences to highlight and drafts a cover letter tailored to the organization. Always reread the result and adjust it in your own words before sending it.</p>`)}</article></main>` }));

  for (const c of COUNTRY_PAGES) {
    const items = open.filter((o) => countryOf(o) === c.name);
    const togo = c.slug === "togo";
    // Page Togo : mots-clés recherchés (OpenSEO, marché Togo) « offre d'emploi togo » 480/mois, « emploi lomé » 260, « stage lomé » 30
    const lome = items.filter((o) => /lom[ée]/i.test(o.pays || ""));
    const nb = (f) => items.filter(f).length;
    const faq = togo ? [
      [t("Où trouver des offres d'emploi au Togo ?", "Where can I find jobs in Togo?"), t(`Cette page rassemble chaque matin les offres d'emploi ouvertes au Togo (${items.length} aujourd'hui, dont ${lome.length} à Lomé) : entreprises togolaises, banques, ONG et agences des Nations Unies. Chaque fiche renvoie vers l'annonce officielle ou vers l'annonce relayée par EmploiTogo ou JobRelais.`, `This page lists every morning the open jobs in Togo (${items.length} today, ${lome.length} in Lomé): Togolese companies, banks, NGOs and UN agencies. Each listing links to the official posting or the ad relayed by EmploiTogo or JobRelais.`)],
      [t("Comment postuler à une offre d'emploi à Lomé ?", "How do I apply for a job in Lomé?"), t("Ouvrez la fiche de l'offre, lisez le profil demandé et la date limite, puis suivez le lien officiel ou envoyez votre dossier à l'adresse indiquée dans l'annonce. Adaptez votre CV et votre lettre de motivation à chaque poste.", "Open the listing, read the required profile and the deadline, then follow the official link or send your application to the address given in the ad. Tailor your CV and cover letter to each job.")],
      [t("Y a-t-il des stages à Lomé ?", "Are there internships in Lomé?"), t(`Oui : ${nb((o) => o.type === "stage")} stage(s) ouvert(s) au Togo aujourd'hui. Utilisez l'onglet « Stages » ci-dessus ou la page des <a href="/stages/">offres de stage</a>.`, `Yes: ${nb((o) => o.type === "stage")} internship(s) open in Togo today. Use the “Internships” tab above or the <a href="/en/stages/">internships page</a>.`)],
      [t("Où voir les avis de recrutement au Togo ?", "Where can I see job vacancy notices in Togo?"), t(`Chaque matin, les avis de recrutement publiés au Togo (« … recrute ») par les entreprises, les cabinets de recrutement, les ONG et les agences des Nations Unies sont vérifiés et regroupés sur cette page : ${items.length} aujourd'hui. Les concours de la fonction publique et des écoles sont sur la page <a href="/concours/">Concours</a>.`, `Every morning, vacancy notices published in Togo by companies, recruitment firms, NGOs and UN agencies are checked and grouped on this page: ${items.length} today. Civil service and school entrance competitions are on the Competitions page.`)],
      [t("Faut-il payer pour postuler ?", "Do I have to pay to apply?"), t("Non. Aucune vraie offre ne demande de payer des frais de dossier. Si une annonce vous demande de l'argent, ne payez pas et signalez-la-nous.", "No. No genuine offer asks for an application fee. If a listing asks you for money, don't pay and report it to us.")],
    ] : [];
    const VILLES = ["Lomé", "Kara", "Sokodé", "Dapaong", "Atakpamé", "Kpalimé", "Tsévié", "Aného", "Notsé", "Bassar", "Mango", "Badou"];
    const plain = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const villes = VILLES.map((v) => [v, items.filter((o) => plain(`${o.pays} ${o.titre} ${o.description || ""}`).includes(plain(v))).length]);
    const villesBlock = togo ? `<section class="page" style="margin-top:20px"><h2>${t("Offres d'emploi par ville au Togo", "Jobs by city in Togo")}</h2><p>${villes.filter(([, n]) => n).map(([v, n]) => `<a href="#q=${encodeURIComponent(plain(v))}" data-q="${esc(plain(v))}">${t("Emploi", "Jobs in")} ${v} (${n})</a>`).join(" · ")}</p><p>${t(`La plupart des recrutements se font à Lomé et dans la région Maritime, mais des postes sont aussi ouverts à Kara, Sokodé, Dapaong, Atakpamé et Kpalimé, surtout dans les ONG, la santé et les projets de développement. Sur chaque fiche, vérifiez le lieu exact, le type de contrat (CDI, CDD, stage, consultance) et le niveau d'études requis.`, `Most recruitment happens in Lomé and the Maritime region, but jobs also open in Kara, Sokodé, Dapaong, Atakpamé and Kpalimé, especially with NGOs, health and development projects. On each listing, check the exact location, contract type and required education level.`)}</p></section>` : "";
    const paysBlock = `<section class="page" style="margin-top:28px"><h2>${t(`Trouver un emploi ${c.de}`, `Finding a job ${deIn(c)}`)}</h2><p>${t(`Cette page rassemble chaque matin les offres ouvertes ${c.de} (${items.length} aujourd'hui) : postes des Nations Unies et des ONG, emplois en entreprise, stages et bourses. Chaque fiche est vérifiée et renvoie vers l'annonce officielle ; vous postulez directement auprès de l'organisme, gratuitement. Vérifiez sur chaque offre si le poste est ouvert à toutes les nationalités ou réservé aux nationaux. Pour plus d'offres, consultez aussi les <a href="/international/">emplois à l'international</a> et les <a href="/ong/">emplois dans les ONG</a>.`, `This page gathers the open offers ${deIn(c)} every morning (${items.length} today): United Nations and NGO positions, company jobs, internships and scholarships. Each listing is checked and links to the official posting; you apply directly to the organization, free of charge. Check on each offer whether the position is open to all nationalities or reserved for nationals. For more offers, see international jobs and NGO jobs.`)}</p></section>`;
    const seoBlock = togo ? villesBlock + `<section class="page" style="margin-top:28px"><h2>${t("Emploi à Lomé et au Togo", "Jobs in Lomé and Togo")}</h2><p>${t(`Aujourd'hui : <b>${items.length}</b> offres ouvertes au Togo, dont <b>${lome.length}</b> à Lomé, <b>${nb((o) => o.secteur === "ong")}</b> dans les ONG, <b>${nb((o) => o.secteur === "onu")}</b> dans les agences des Nations Unies et <b>${nb((o) => o.type === "stage")}</b> stage(s). Les recrutements des entreprises togolaises sont relayés depuis EmploiTogo et JobRelais quand l'annonce donne l'employeur, le poste, la façon de postuler et la date limite.`, `Today: <b>${items.length}</b> open offers in Togo, <b>${lome.length}</b> in Lomé, <b>${nb((o) => o.secteur === "ong")}</b> with NGOs, <b>${nb((o) => o.secteur === "onu")}</b> with UN agencies and <b>${nb((o) => o.type === "stage")}</b> internship(s). Togolese companies' recruitments are relayed from EmploiTogo and JobRelais when the ad gives the employer, the job, how to apply and the deadline.`)}</p><p>${t(`Vous cherchez aussi ailleurs ? Voir les <a href="/international/">emplois à l'international</a>, les <a href="/ong/">emplois dans les ONG</a> et les programmes pour <a href="/etranger/">travailler à l'étranger</a>.`, `Looking elsewhere too? See <a href="/en/international/">international jobs</a>, <a href="/en/ong/">NGO jobs</a> and programmes to <a href="/en/etranger/">work abroad</a>.`)}</p><h2>${t("Questions fréquentes", "Frequently asked questions")}</h2>${faq.map(([q, r]) => `<h3>${q}</h3><p>${r}</p>`).join("")}</section>` : paysBlock;
    const faqLd = togo ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r.replace(/<[^>]+>/g, "") } })) }] : [];
    write(`pays/${c.slug}/index.html`, listPage({ pathname: `/pays/${c.slug}/`, title: togo ? t(`Emploi Togo : offres d'emploi à Lomé (${MOIS_MAJ()})`, `Jobs in Togo and Lomé (${MOIS_MAJ()})`) : t(`Emploi ${c.de} : offres et recrutement (${MOIS_MAJ()})`, `Jobs ${deIn(c)} (${MOIS_MAJ()})`), h1: togo ? t(`Offres d'emploi et avis de recrutement au Togo et à <em>Lomé</em>`, `Jobs in Togo and <em>Lomé</em>`) : t(`Offres d'emploi et stages <em>${esc(c.de)}</em>`, `Jobs and internships <em>${esc(deIn(c))}</em>`), lede: togo ? t(`${items.length} offres d'emploi et avis de recrutement ouverts au Togo, dont ${lome.length} à Lomé : entreprises, ONG, Nations Unies, stages et concours, avec le lien officiel. Mis à jour chaque matin.`, `${items.length} open jobs in Togo, ${lome.length} in Lomé: company recruitment, NGOs, UN agencies and internships, with the official link. Updated every morning.`) : t(`${items.length} offres ouvertes ${c.de} : emplois dans les ONG et les agences des Nations Unies, stages et opportunités locales, avec le lien vers l'annonce officielle. Mis à jour chaque jour. Voir aussi les <a href="/international/" style="color:#F2B734">offres à l'international</a>.`, `${items.length} open offers ${deIn(c)}: jobs with NGOs and UN agencies, internships and local opportunities, with a link to the official posting. Updated daily. See also <a href="/international/" style="color:#F2B734">international offers</a>.`), items, all, showTabs: true, seoBlock, extraLd: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t(`Offres ${c.de}`, `Jobs ${deIn(c)}`), `/pays/${c.slug}/`]]), ...faqLd] }));
  }
  for (const [type, p] of [["bourse", "/bourses/"], ["emploi", "/emplois/"], ["stage", "/stages/"], ["formation", "/formations/"]]) {
    write(`${p.slice(1)}index.html`, listPage({ pathname: p,
      title: `${t({ bourse: "Bourses d'études ouvertes", emploi: "Offres d'emploi en Afrique", stage: "Offres de stage au Togo et en Afrique", formation: "Formations gratuites et financées" }[type], { bourse: "Open scholarships for African students", emploi: "Jobs in Africa and international organizations", stage: "Internships in Africa and abroad", formation: "Free and funded training" }[type])} (${MOIS_MAJ()})`,
      h1: t({ bourse: "Bourses d'études ouvertes", emploi: "Offres d'emploi ouvertes", stage: "Offres de stage ouvertes", formation: "Formations ouvertes" }[type], { bourse: "Open scholarships", emploi: "Open jobs", stage: "Open internships", formation: "Open training" }[type]),
      lede: t({ bourse: "Bourses d'études de licence, master et doctorat accessibles aux étudiants africains, classées par date limite.", emploi: "Offres d'emploi en Afrique et dans les organisations internationales, classées par date limite.", stage: "Stages pour étudiants et jeunes diplômés au Togo, en Afrique et à l'international, classés par date limite, avec le lien officiel pour postuler.", formation: "Formations gratuites ou financées, en ligne et en présentiel, pour développer vos compétences." }[type], { bourse: "Bachelor's, master's and PhD scholarships open to African students, sorted by deadline.", emploi: "Jobs in Africa and with international organizations, sorted by deadline.", stage: "Internships for students and recent graduates in Togo, Africa and abroad, sorted by deadline, with the official link to apply.", formation: "Free or funded training, online and in person, to build your skills, with the official link to register." }[type]),
      items: open.filter((o) => o.type === type), all, showTabs: false }));
  }
  // Concours et appels à candidatures (mot-clé très recherché au Togo : « concours », « appel à candidatures »)
  const isConcours = (o) => o.concours === true || /\b(concours|appel à candidatures|appels à candidatures|compétition|competition|challenge|hackathon|prix\s|fellowship|appel à projets)\b/i.test(`${o.titre} ${o.description || ""}`);
  const concours = open.filter(isConcours);
  write("concours/index.html", listPage({ pathname: "/concours/", title: t(`Concours et appels à candidatures (${MOIS_MAJ()})`, `Competitions and calls for applications (${MOIS_MAJ()})`), h1: t("Concours et <em>appels à candidatures</em>", "Competitions and <em>calls for applications</em>"), lede: t(`${concours.length} concours, prix, programmes sélectifs et appels à candidatures ouverts aux candidats du Togo et d'Afrique, avec le lien officiel et la date limite.`, `${concours.length} competitions, prizes, selective programmes and calls for applications open to candidates from Togo and Africa, with the official link and deadline.`), items: concours, all, showTabs: true,
    seoBlock: `<section class="page" style="margin-top:28px"><h2>${t("Concours au Togo et en Afrique", "Competitions in Togo and Africa")}</h2><p>${t(`Cette page regroupe les concours et les sélections ouverts en ce moment : concours de recrutement, programmes Jeunes Professionnels, concours d'entrée dans les grandes écoles, prix littéraires et scientifiques, compétitions pour entrepreneurs et appels à candidatures. Chaque fiche renvoie vers l'annonce officielle. Lisez bien les conditions d'âge, de diplôme et de nationalité, et méfiez-vous de tout concours qui demande de payer pour obtenir un poste. Voir aussi les <a href="/pays/togo/">avis de recrutement au Togo</a> et les <a href="/bourses/">bourses d'études</a>.`, `This page gathers the competitions and selections open right now: recruitment competitions, Young Professionals programmes, entrance exams for top schools, literary and scientific prizes, competitions for entrepreneurs and calls for applications. Each listing links to the official announcement. Check the age, degree and nationality requirements carefully, and beware of any competition that asks you to pay to get a job.`)}</p></section>`,
    extraLd: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Concours", "Competitions"), "/concours/"]])] }));
  const consult = open.filter(isConsult);
  write("consultances/index.html", listPage({ pathname: "/consultances/", title: t(`Consultances ONG et Nations Unies (${MOIS_MAJ()})`, `Consultancies with NGOs and the UN (${MOIS_MAJ()})`), h1: t("Consultances pour <em>consultants</em> et experts", "Consultancies for <em>consultants</em> and experts"), lede: t(`${consult.length} consultances ouvertes : évaluations de projets, études, formations et missions d'expertise pour les ONG, les agences des Nations Unies et les bailleurs, au Togo et en Afrique. Termes de référence et lien officiel sur chaque fiche.`, `${consult.length} open consultancies: project evaluations, studies, training and expert assignments for NGOs, UN agencies and donors in Togo and Africa. Terms of reference and official link on every listing.`), items: consult, all, showTabs: false,
    seoBlock: `<section class="page" style="margin-top:28px"><h2>${t("Trouver une consultance en Afrique", "Finding a consultancy in Africa")}</h2><p>${t(`Les ONG, les agences des Nations Unies et les projets financés par les bailleurs recrutent régulièrement des consultants individuels ou des cabinets pour des missions courtes : évaluation finale ou à mi-parcours, étude de base, collecte de données, formation, audit, accompagnement technique. Lisez bien les termes de référence (TDR) : profil demandé, durée, livrables, et pièces à fournir (offre technique et offre financière). Chaque fiche renvoie vers l'avis officiel. Voir aussi les <a href="/ong/">emplois dans les ONG</a> et les <a href="/concours/">appels à candidatures</a>.`, `NGOs, UN agencies and donor-funded projects regularly hire individual consultants or firms for short assignments: final or mid-term evaluations, baseline studies, data collection, training, audits and technical support. Read the terms of reference carefully: required profile, duration, deliverables and documents to submit (technical and financial proposals). Each listing links to the official notice.`)}</p></section>`,
    extraLd: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Consultances", "Consultancies"), "/consultances/"]])] }));
  write("ong/index.html", listPage({ pathname: "/ong/", title: t(`Emploi ONG en Afrique et au Togo (${MOIS_MAJ()})`, `NGO jobs in Africa and Togo (${MOIS_MAJ()})`), h1: t("Emplois et stages dans les <em>ONG</em>", "Jobs and internships with <em>NGOs</em>"), lede: t(`${open.filter(isOng).length} offres ouvertes dans les ONG humanitaires et de développement au Togo et en Afrique : santé, éducation, protection, agriculture, eau. Lien officiel sur chaque fiche.`, `${open.filter(isOng).length} open jobs with humanitarian and development NGOs in Togo and Africa: health, education, protection, agriculture, water. Official link on every listing.`), items: open.filter(isOng), all, showTabs: true }));
  for (const o of all) write(`offres/${o.id}/index.html`, offerPage(o, all));
  // Pages « Recrutement <organisation> » et page d'index des recruteurs.
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  for (const r of RECRUITER_PAGES) {
    const p = `/recruteurs/${r.slug}/`;
    const name = r.full !== r.short ? `${r.short} (${r.full})` : r.short;
    const pays = [...new Set(r.open.map((o) => cname(countryOf(o))).filter(Boolean))];
    const hosts = Object.entries(r.items.reduce((m, o) => { const h = hostOf(o.lien); if (h) m[h] = (m[h] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([h]) => h).slice(0, 2);
    const closed = r.items.filter((o) => !isOpen(o)).sort((a, b) => (b.dateLimite || "").localeCompare(a.dateLimite || "")).slice(0, 10);
    const nType = (k) => r.open.filter((o) => o.type === k).length;
    const typesTxt = ALL_TYPES.filter((k) => nType(k)).map((k) => `${nType(k)} ${(nType(k) > 1 ? TYPES_PL[k] : TYPES[k]).toLowerCase()}`).join(", ");
    const next = r.open.filter((o) => o.dateLimite)[0];
    const n = r.open.length, pl = n > 1 ? "s" : "";
    const seoBlock = `<section class="page" style="margin-top:28px"><h2>${t(`${esc(r.short)} recrute : ce qu'il faut savoir`, `${esc(r.short)} recruitment: what to know`)}</h2><p>${t(`Aujourd'hui, ${esc(name)} a <b>${n}</b> offre${pl} ouverte${pl} relayée${pl} sur ${NAME} (${typesTxt})${pays.length ? `, dans les pays suivants : ${esc(pays.join(", "))}` : ""}.${next ? ` La prochaine date limite est le <b>${fmt(next.dateLimite)}</b>.` : ""} Chaque fiche résume le poste et renvoie vers l'annonce officielle.`, `Today ${esc(name)} has <b>${n}</b> open offer${pl} listed on ${NAME} (${typesTxt})${pays.length ? `, in: ${esc(pays.join(", "))}` : ""}.${next ? ` The next deadline is <b>${fmt(next.dateLimite)}</b>.` : ""} Each listing summarises the job and links to the official posting.`)}</p><h3>${t("Comment postuler", "How to apply")}</h3><p>${t(`La candidature se fait uniquement sur le portail officiel de l'organisation${hosts.length ? ` (${hosts.map(esc).join(", ")})` : ""}. Lisez si le poste est ouvert aux candidats internationaux ou réservé aux nationaux du pays, préparez un CV adapté à l'offre et respectez la date limite. Un recrutement ne demande jamais de payer des frais : méfiez-vous de toute annonce « ${esc(r.short)} recrute » qui réclame de l'argent ou passe par un numéro WhatsApp privé.`, `Applications are made only on the organization's official portal${hosts.length ? ` (${hosts.map(esc).join(", ")})` : ""}. Check whether the job is open to international candidates or reserved for nationals, tailor your CV to the offer and meet the deadline. A genuine recruitment never asks for fees: beware of any "${esc(r.short)} is hiring" message asking for money or using a private WhatsApp number.`)}</p>${closed.length ? `<h3>${t(`Recrutements ${esc(r.short)} récemment clôturés`, `Recently closed ${esc(r.short)} jobs`)}</h3><ul>${closed.map((o) => `<li><a href="/offres/${o.id}/">${esc(F(o, "titre"))}</a> – ${esc(F(o, "pays"))} (${t("clôturé le", "closed")} ${fmt(o.dateLimite)})</li>`).join("")}</ul><p>${t("Ces postes sont fermés : ils montrent les profils que l'organisation recrute régulièrement.", "These jobs are closed: they show the profiles the organization hires regularly.")}</p>` : ""}<p>${t(`Voir aussi : <a href="/recruteurs/">tous les recruteurs</a>, <a href="/ong/">emplois dans les ONG</a>, <a href="/international/">emplois à l'international</a> et notre <a href="/outil-cv/">outil CV</a>.`, `See also: all recruiters, NGO jobs, international jobs and our CV tool.`)}</p></section>`;
    write(`recruteurs/${r.slug}/index.html`, listPage({ pathname: p,
      title: t(`${r.short} recrutement : offres ouvertes (${MOIS_MAJ()})`, `${r.short} jobs and recruitment (${MOIS_MAJ()})`),
      h1: t(`${esc(r.short)} recrute : <em>offres d'emploi ouvertes</em>`, `${esc(r.short)} jobs: <em>open vacancies</em>`),
      lede: t(`${n} offre${pl} ouverte${pl} chez ${esc(name)}${pays.length ? ` (${esc(pays.slice(0, 3).join(", "))}${pays.length > 3 ? "…" : ""})` : ""} : lien officiel et date limite, vérifiés chaque matin.`, `${n} open offer${pl} at ${esc(name)}${pays.length ? ` (${esc(pays.slice(0, 3).join(", "))}${pays.length > 3 ? "…" : ""})` : ""}: official link and deadline, checked every morning.`),
      items: r.open, all, showTabs: r.open.length > 3, seoBlock,
      extraLd: [breadcrumbLd([[t("Accueil", "Home"), "/"], [t("Recruteurs", "Recruiters"), "/recruteurs/"], [r.short, p]])] }));
  }
  write("recruteurs/index.html", simplePage("/recruteurs/", t(`Qui recrute en ce moment ? Organisations et entreprises (${MOIS_MAJ()})`, `Who is hiring now? Organizations and companies (${MOIS_MAJ()})`), t(`${RECRUITER_PAGES.length} organisations qui recrutent en ce moment au Togo et en Afrique : agences des Nations Unies, ONG et entreprises, avec leurs offres ouvertes.`, `${RECRUITER_PAGES.length} organizations hiring now in Togo and Africa: UN agencies, NGOs and companies, with their open offers.`), `<p>${t("Cliquez sur une organisation pour voir toutes ses offres ouvertes, vérifiées chaque matin, avec le lien officiel pour postuler.", "Click an organization to see all its open offers, checked every morning, with the official link to apply.")}</p><ul class="recruteurs">${RECRUITER_PAGES.map((r) => `<li><a href="/recruteurs/${r.slug}/">${esc(r.full !== r.short ? `${r.short} – ${r.full}` : r.short)}</a> <b>${r.open.length}</b></li>`).join("")}</ul>`, { h1: t("Qui recrute en ce moment ?", "Who is hiring now?") }));

  write("guides/index.html", simplePage("/guides/", t("Conseils pour réussir vos candidatures", "Advice for successful applications"), t("Guides pratiques pour postuler aux bourses, stages et emplois et éviter les arnaques.", "Practical guides to apply for scholarships, internships and jobs and avoid scams."), `<p>${t(`Des guides pratiques, rédigés par l'équipe ${NAME}, pour préparer vos candidatures.`, `Practical guides written by the ${NAME} team to prepare your applications. These guides are currently in French.`)}</p><div class="list">${articles.map((a) => `<div class="card"><h2><a href="/guides/${a.slug}/">${esc(a.titre)}</a></h2><p style="margin:0">${esc(a.resume)}</p></div>`).join("")}</div>${t(`<h2>Les 5 règles d'une bonne candidature</h2><ol><li><b>Lisez l'offre en entier</b> : notez les diplômes, l'expérience et les langues demandés, puis vérifiez que vous les avez avant de postuler.</li><li><b>Adaptez votre CV à chaque offre</b> : mettez en avant les compétences et les résultats qui correspondent au poste, avec des chiffres quand c'est possible.</li><li><b>Écrivez une lettre courte et précise</b> : expliquez pourquoi ce poste, pourquoi cette organisation et ce que vous apporterez.</li><li><b>Respectez la date limite</b> : envoyez votre dossier quelques jours avant, car certaines offres ferment plus tôt que prévu.</li><li><b>Méfiez-vous des arnaques</b> : une vraie offre ne demande jamais de payer pour postuler, pour un visa garanti ou pour un entretien.</li></ol><p>Pour préparer un CV clair et une lettre adaptée, utilisez notre <a href="/outil-cv/">outil CV</a>. Pour trouver des offres vérifiées, consultez les <a href="/pays/togo/">offres d'emploi au Togo</a>, les <a href="/stages/">stages</a> et les <a href="/bourses/">bourses d'études</a>, mis à jour chaque matin.</p>`, `<h2>5 rules for a good application</h2><ol><li><b>Read the whole posting</b>: note the degrees, experience and languages required, and check you have them before applying.</li><li><b>Tailor your CV to each offer</b>: highlight the skills and results that match the job, with figures where possible.</li><li><b>Write a short, precise cover letter</b>: explain why this job, why this organization and what you will bring.</li><li><b>Respect the deadline</b>: send your application a few days early, as some offers close sooner than planned.</li><li><b>Beware of scams</b>: a real offer never asks you to pay to apply, for a guaranteed visa or for an interview.</li></ol><p>To prepare a clear CV and a tailored cover letter, use our <a href="/en/outil-cv/">CV tool</a>. For verified offers, browse jobs in Togo, internships and scholarships, updated every morning.</p>`)}`, { h1: t("Guides et conseils pour postuler", "Guides and tips to apply") }));
  if (LANG === "fr") for (const a of articles) {
    write(`guides/${a.slug}/index.html`, layout({ title: a.titre, description: a.resume, pathname: `/guides/${a.slug}/`, ogType: "article", enAvailable: false,
      jsonld: { "@context": "https://schema.org", "@type": "Article", headline: a.titre, datePublished: a.date, inLanguage: "fr", publisher: { "@type": "Organization", name: NAME, url: SITE } },
      body: `<main class="wrap layout"><div><nav class="crumbs"><a href="/">Accueil</a> › <a href="/guides/">Conseils</a></nav><article class="page"><h1>${esc(a.titre)} <span style="font-weight:400">– guide pratique</span></h1><p class="crumbs">Publié le ${fmt(a.date)}</p>${a.html}</article></div>${sideBar(open)}</main>` }));
  }

  const contactLines = [CONTACT_EMAIL && `<li>E-mail : <b><a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a></b></li>`, CONTACT_WHATSAPP && `<li>WhatsApp : <b><a href="https://wa.me/${CONTACT_WHATSAPP.replace(/\D/g, "")}" target="_blank" rel="noopener">${esc(CONTACT_WHATSAPP)}</a></b></li>`].filter(Boolean).join("");
  write("a-propos/index.html", simplePage("/a-propos/", t("À propos", "About us"), t(`${NAME} aide gratuitement les jeunes et les professionnels à trouver des emplois, stages et bourses.`, `${NAME} helps young people and professionals find jobs, internships and scholarships for free.`), t(`<p>${NAME} est un service gratuit créé pour aider les jeunes et les professionnels d'Afrique francophone à trouver plus facilement des offres d'emploi, des stages et des bourses d'études.</p><h2>Ce que nous faisons</h2><p>Chaque matin, nous consultons les sites des organisations internationales, des universités, des fondations et des recruteurs, ainsi que des sites spécialisés. Nous sélectionnons les offres encore ouvertes, nous résumons l'essentiel en français et nous indiquons toujours le lien vers la source.</p><h2>Nos engagements</h2><ul><li>Aucune offre ne demande de payer pour postuler. Nous retirons toute annonce suspecte.</li><li>Chaque fiche indique sa source. Les dates sont vérifiées au moment de la publication, mais peuvent changer : consultez toujours le site officiel.</li><li>Les offres clôturées sont retirées régulièrement.</li></ul><h2>À qui s'adresse le site</h2><p>Aux étudiants qui cherchent un stage ou une bourse, aux jeunes diplômés qui veulent un premier emploi, aux professionnels qui visent une ONG, une agence des Nations unies ou un poste à l'étranger, et aux personnes qui veulent se former gratuitement. Une place particulière est donnée au <a href="/pays/togo/">Togo et à Lomé</a> : les sites d'emploi togolais sont consultés en premier chaque jour.</p><h2 id="verification">Comment nous vérifions les offres</h2><p>Une offre n'est publiée que si l'employeur ou le cabinet de recrutement est nommé, si la façon de postuler est claire et si la date limite n'est pas dépassée. Pour les grandes organisations, nous renvoyons toujours vers leur portail officiel de recrutement. Les annonces anonymes, les formulaires douteux et les offres qui demandent de l'argent sont écartés.</p><h2>Financement</h2><p>Le site est gratuit pour les visiteurs. Il est financé par des publicités affichées par Google AdSense. Une remarque ou une offre à proposer ? <a href="/contact/">Contactez-nous</a>.</p>`, `<p>${NAME} ("Job Opportunities") is a free service created to help young people and professionals in Africa find jobs, internships and scholarships more easily.</p><h2>What we do</h2><p>Every morning we check the websites of international organizations, universities, foundations and recruiters, as well as specialised job sites. We select the offers that are still open, summarise the essentials and always link to the original source.</p><h2>Our commitments</h2><ul><li>No offer asks you to pay to apply. We remove any suspicious posting.</li><li>Every listing shows its source. Dates are checked when published but may change: always check the official website.</li><li>Closed offers are removed regularly.</li></ul><h2>Who the site is for</h2><p>Students looking for an internship or a scholarship, recent graduates seeking a first job, professionals aiming for an NGO, a United Nations agency or a job abroad, and anyone who wants free training. Togo and Lomé get special attention: Togolese job sites are checked first every day.</p><h2 id="verification">How we check offers</h2><p>An offer is published only if the employer or recruitment firm is named, the way to apply is clear and the deadline has not passed. For large organizations we always link to their official recruitment portal. Anonymous ads, dubious forms and offers that ask for money are rejected.</p><h2>Funding</h2><p>The site is free for visitors. It is funded by advertising served by Google AdSense. A comment or an offer to share? <a href="/contact/">Contact us</a>.</p>`)));
  write("contact/index.html", simplePage("/contact/", t("Contact", "Contact us"), t(`Contacter ${NAME} : signaler une erreur ou une fausse offre, proposer une offre d'emploi, de stage ou de bourse, ou poser une question.`, `Contact ${NAME}: report an error or a fake offer, submit a job, internship or scholarship, or ask a question.`), t(`<p>Une question, une offre à signaler, une erreur dans une annonce ? Écrivez-nous :</p>${contactLines ? `<ul>${contactLines}</ul>` : ""}
<h2>Signaler une erreur ou une fausse offre</h2><p>Indiquez l'adresse de la fiche concernée sur notre site et ce qui ne va pas (date limite, lien, conditions). Nous vérifions sur la source officielle et nous corrigeons ou retirons l'offre. Si une annonce vous demande de payer pour postuler, ne payez pas et signalez-la-nous : aucune offre publiée ici ne doit être payante.</p>
<h2>Proposer une offre</h2><p>Vous êtes un recruteur, une ONG, une école ou une fondation ? Envoyez-nous l'intitulé du poste, le lieu, la date limite et le lien officiel ou l'adresse de candidature. La publication est gratuite, après vérification.</p>
<h2>Ce que nous ne faisons pas</h2><p>Nous ne recevons pas les candidatures et nous ne recrutons pas pour les employeurs : envoyez toujours votre dossier directement par le lien ou l'adresse indiqués sur chaque offre. Pour préparer votre CV et votre lettre de motivation, utilisez notre <a href="/outil-cv/">outil CV</a> et nos <a href="/guides/">guides pratiques</a>.</p>
<h2>Délai de réponse</h2><p>Nous lisons tous les messages et répondons en général sous deux à trois jours ouvrés. Les signalements de fausses offres sont traités en priorité, souvent le jour même. Pour recevoir les nouvelles offres chaque matin, partagez le message du jour dans vos groupes WhatsApp ou consultez la page <a href="/pays/togo/">emplois au Togo</a>.</p>`, `<p>A question, an offer to share, an error in a listing? Write to us:</p>${contactLines ? `<ul>${contactLines}</ul>` : ""}
<h2>Report an error or a fake offer</h2><p>Send us the address of the listing on our site and what is wrong (deadline, link, conditions). We check the official source and correct or remove the offer. If a listing asks you to pay to apply, do not pay and report it to us: no offer published here should ever charge applicants.</p>
<h2>Submit an offer</h2><p>Are you a recruiter, NGO, school or foundation? Send us the job title, location, deadline and the official link or application address. Publication is free, after checking.</p>
<h2>What we don't do</h2><p>We don't receive applications and we don't recruit for employers: always send your application directly through the link or address given on each offer. To prepare your CV and cover letter, use our <a href="/outil-cv/">CV tool</a> and our <a href="/guides/">practical guides</a> (in French).</p>
<h2>Response time</h2><p>We read every message and usually reply within two to three working days. Reports of fake offers are handled first, often the same day. To get new offers every morning, check our page of jobs in Togo or the latest listings on the home page. Employers and NGOs can also ask us to list their recruitment portal so that their new vacancies are checked every day.</p>`)));
  write("confidentialite/index.html", simplePage("/confidentialite/", t("Politique de confidentialité et cookies", "Privacy and cookie policy"), t(`Comment ${NAME} traite vos données personnelles, utilise les cookies et la publicité, et comment refuser les annonces personnalisées.`, `How ${NAME} handles your personal data, uses cookies and advertising, and how to opt out of personalised ads.`), t(`<p>Dernière mise à jour : ${fmt(data.maj)}.</p><h2>Données que nous collectons</h2><p>${NAME} ne demande ni inscription ni dossier de candidature. Nous ne collectons pas vos nom, adresse ou CV. Si vous nous écrivez, nous utilisons votre message uniquement pour vous répondre.</p><h2>Publicité et cookies</h2><p>Ce site affiche des publicités fournies par Google AdSense. Google et ses partenaires utilisent des cookies pour diffuser des annonces en fonction de vos visites sur ce site et sur d'autres sites. Google utilise notamment le cookie DoubleClick pour proposer des annonces personnalisées.</p><p>Vous pouvez désactiver la publicité personnalisée dans les <a href="https://adssettings.google.com" target="_blank" rel="noopener">paramètres des annonces Google</a>, et en savoir plus sur <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">l'utilisation des données par Google</a>. Pour les visiteurs de l'Espace économique européen, du Royaume-Uni et de la Suisse, un bandeau de consentement vous permet d'accepter ou de refuser ces cookies.</p><h2>Liens externes</h2><p>Les offres renvoient vers des sites tiers (organismes, universités, sites d'annonces) qui ont leur propre politique de confidentialité.</p><h2>Mesure d'audience</h2><p>Nous mesurons les visites avec GoatCounter, un service de statistiques sans cookie qui ne collecte aucune donnée personnelle : il compte les pages consultées, le site d'origine de la visite, le pays et le type d'appareil, pour savoir quelles offres intéressent le plus nos lecteurs et améliorer le site. Ces statistiques ne permettent pas de vous identifier.</p><h2>Durée de conservation</h2><p>Les messages que vous nous envoyez sont conservés le temps nécessaire pour vous répondre, puis supprimés au plus tard au bout de douze mois. Les cookies publicitaires de Google suivent les durées indiquées dans la politique de Google.</p><h2>Vos droits</h2><p>Vous pouvez nous demander à tout moment l'accès, la correction ou la suppression des informations que vous nous avez transmises, via la page <a href="/contact/">Contact</a>. Nous répondons dans un délai d'un mois.</p>`, `<p>Last updated: ${fmt(data.maj)}.</p><h2>Data we collect</h2><p>${NAME} requires no sign-up and no application file. We do not collect your name, address or CV. If you write to us, we use your message only to reply.</p><h2>Advertising and cookies</h2><p>This site shows ads provided by Google AdSense. Google and its partners use cookies to serve ads based on your visits to this and other websites. Google uses the DoubleClick cookie to serve personalised ads.</p><p>You can turn off personalised advertising in <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google ad settings</a> and learn more about <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">how Google uses data</a>. Visitors from the European Economic Area, the UK and Switzerland can accept or refuse these cookies through a consent banner.</p><h2>External links</h2><p>Offers link to third-party websites (organizations, universities, job boards) that have their own privacy policies.</p><h2>Audience measurement</h2><p>We measure visits with GoatCounter, a cookie-free analytics service that collects no personal data: it counts pages viewed, the referring site, country and device type, so we know which offers interest our readers most and can improve the site. These statistics do not identify you.</p><h2>Retention</h2><p>Messages you send us are kept only as long as needed to reply, then deleted within twelve months at the latest. Google advertising cookies follow the retention periods set out in Google's policy.</p><h2>Your rights</h2><p>You can ask us at any time to access, correct or delete the information you sent us, through the <a href="/contact/">Contact</a> page. We reply within one month.</p>`), { h1: t("Confidentialité, cookies et publicité", "Privacy, cookies and advertising") }));
  write("mentions-legales/index.html", simplePage("/mentions-legales/", t("Mentions légales", "Legal notice"), t(`Mentions légales du site ${NAME} : éditeur, hébergeur, origine des offres publiées et demandes de retrait.`, `Legal notice of ${NAME}: publisher, hosting provider, source of the listings and removal requests.`), `<p><b>${t("Éditeur", "Publisher")} :</b> KOSSI Kodjovi Soké (EDEM MEET), Togo.</p>${contactLines ? `<ul>${contactLines}</ul>` : ""}<p><b>${t("Hébergement", "Hosting")} :</b> Render Services, Inc., San Francisco, ${t("États-Unis", "USA")}.</p><p><b>${t("Contenu", "Content")} :</b> ${t("les offres sont résumées à partir de sources publiques citées sur chaque fiche. Les marques et noms d'organisations appartiennent à leurs propriétaires. Pour toute demande de retrait, contactez-nous.", "offers are summarised from public sources cited on each listing. Trademarks and organization names belong to their owners. For any removal request, contact us.")}</p>`, { noindex: true }));
  write("404.html", simplePage("/404.html", t("Page introuvable", "Page not found"), t("Page introuvable.", "Page not found."), `<p>${t("Cette offre a peut-être été clôturée et retirée.", "This offer may have closed and been removed.")} <a href="/">${t("Voir les offres ouvertes", "See open offers")}</a>.</p>`, { noindex: true }));
}

for (LANG of ["fr", "en"]) buildLang();
LANG = "fr";

const waParts = whatsappParts(open);
// Pages de redirection courtes /o/<code>/ → fiche de l'offre.
for (const o of all) write(`o/${shortCode(o.id)}/index.html`, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(o.titre)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/offres/${o.id}/"><meta http-equiv="refresh" content="0;url=/offres/${o.id}/"><meta property="og:title" content="${esc(o.titre)}"><meta property="og:description" content="${esc(`${o.organisme} · ${o.pays} · Date limite : ${fmt(o.dateLimite)}`)}"><meta property="og:image" content="${SITE}/og.png"></head><body><p><a href="/offres/${o.id}/">Voir l'offre</a></p><script>location.replace("/offres/${o.id}/")</script></body></html>`);
write("whatsapp/index.html", simplePage("/whatsapp/", "Message WhatsApp du jour", "Message prêt à partager.", `<p>${waParts.length > 1 ? `Le message du jour est découpé en <b>${waParts.length} parties</b> pour que tous les liens restent cliquables dans WhatsApp. Envoyez-les <b>l'une après l'autre</b>, dans l'ordre.` : "Le message du jour est prêt à partager dans vos groupes."}</p>
<p class="crumbs">« Envoyer sur WhatsApp » ouvre WhatsApp avec la partie déjà écrite : choisissez le groupe puis envoyez. « Copier » met le texte dans le presse-papiers.</p>
${waParts.map((txt, i) => `<h2>Partie ${i + 1} / ${waParts.length}</h2>
<div class="share" style="margin:10px 0">
<a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener" style="background:#1FA855;color:#fff;font-size:1.05rem;padding:12px 20px">Envoyer la partie ${i + 1} sur WhatsApp</a>
<button class="btn ghost copy" type="button" data-i="${i}" style="font-size:1.05rem;padding:12px 20px">Copier la partie ${i + 1}</button>
</div>
<p class="ok" id="ok${i}" aria-live="polite" style="font-weight:700;color:var(--brand);min-height:1.5em"></p>
<pre class="wa" id="msg${i}">${esc(txt)}</pre>`).join("\n")}
<script>
[].forEach.call(document.querySelectorAll('button.copy'),function(b){b.addEventListener('click',function(){
  var i=b.getAttribute('data-i'), t=document.getElementById('msg'+i).textContent, ok=document.getElementById('ok'+i), label=b.textContent;
  function done(){ ok.textContent='Copié ! Collez-le maintenant dans WhatsApp.'; b.textContent='Copié ✓'; setTimeout(function(){b.textContent=label;},3000); }
  function fallback(){ var ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.top='0'; ta.style.opacity='0'; document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0,t.length); var res=false; try{res=document.execCommand('copy');}catch(e){} document.body.removeChild(ta); if(res) done(); else ok.textContent='Copie automatique impossible : appuyez longuement sur le texte pour le copier.'; }
  if(navigator.clipboard && window.isSecureContext){ navigator.clipboard.writeText(t).then(done,fallback); } else { fallback(); }
});});
</script>`, { noindex: true, enAvailable: false }));
// Anciennes adresses d'offres retirées comme doublons mais déjà partagées : redirection vers l'offre gardée
const ALIASES = { "canada-jobbank-50787348": "canada-cuisinier-trois-rivieres-takotako" };
// Redirection 301 gérée par une règle Render (routes), plus de page HTML de 4 mots.
if (false) for (const [from, to] of Object.entries(ALIASES)) if (all.some((o) => o.id === to) && !all.some((o) => o.id === from)) write(`offres/${from}/index.html`, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Offre déplacée</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/offres/${to}/"><meta http-equiv="refresh" content="0;url=/offres/${to}/"></head><body><p><a href="/offres/${to}/">Voir l'offre</a></p></body></html>`);
write("whatsapp.txt", waParts.join("\n\n━━━━━━━━━━ partie suivante ━━━━━━━━━━\n\n"));

// ─── Publication quotidienne sur LinkedIn et Facebook (via Zapier, flux RSS social.xml) ───
// Un article par jour de publication : les nouvelles offres du jour, Togo d'abord. Zapier lit ce flux
// chaque matin et publie l'article sur les pages, sans Claude. Le guid (date) empêche les doublons.
const xmlEsc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SOCIAL_MAX = 6;
// Afrique (hors Togo) d'abord, puis le Togo, puis le reste du monde : les pages LinkedIn et Facebook
// touchent toute l'Afrique francophone, pas seulement le Togo.
const AFRIQUE = /^(Afrique|Algérie|Angola|Bénin|Botswana|Burkina Faso|Burundi|Cameroun|Cap-Vert|Centrafrique|République centrafricaine|Comores|Congo|RD Congo|République démocratique du Congo|Côte d'Ivoire|Djibouti|Égypte|Érythrée|Eswatini|Éthiopie|Gabon|Gambie|Ghana|Guinée|Guinée-Bissau|Guinée équatoriale|Kenya|Lesotho|Libéria|Libye|Madagascar|Malawi|Mali|Maroc|Maurice|Mauritanie|Mozambique|Namibie|Niger|Nigeria|Nigéria|Ouganda|Rwanda|Sao Tomé|Sénégal|Seychelles|Sierra Leone|Somalie|Soudan|Soudan du Sud|Tanzanie|Tchad|Tunisie|Zambie|Zimbabwe|Afrique du Sud|Afrique de l'Ouest|Afrique centrale|Sahel)\b/i;
const isTogo = (o) => /^Togo/.test(o.pays || "");
const isAfrique = (o) => !isTogo(o) && AFRIQUE.test(o.pays || "");
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function socialPick(day) {
  const fresh = open.filter((o) => o.publie === day);
  const rang = (o) => (isAfrique(o) ? 0 : isTogo(o) ? 1 : isInternational(o) ? 2 : 3);
  const tri = [...fresh].sort((a, b) => rang(a) - rang(b) || (a.dateLimite || "9999").localeCompare(b.dateLimite || "9999"));
  // Jusqu'à 3 offres d'Afrique et 2 du Togo, puis on complète dans l'ordre
  const base = [...tri.filter(isAfrique).slice(0, 3), ...tri.filter(isTogo).slice(0, 2)];
  const pick = [...base, ...tri.filter((o) => !base.includes(o))].slice(0, SOCIAL_MAX).sort((a, b) => rang(a) - rang(b));
  return { fresh, pick };
}
// Visuel du jour (1200 × 630) : date, nombre d'offres et premiers postes, couleur qui change chaque jour.
// Dessiné avec @resvg/resvg-js s'il est installé (npm install sur Render) ; sinon, pas d'image.
let Resvg = null;
try { const m = await import("@resvg/resvg-js"); Resvg = m.Resvg ?? m.default?.Resvg ?? null; } catch { Resvg = null; }
const PALETTES = [["#0B2A24", "#1d5a46", "#F2B734"], ["#10243f", "#1f4e8c", "#F2B734"], ["#2a0f24", "#7a2357", "#FFD166"], ["#1f1606", "#7a5410", "#FFE08A"], ["#0d2b2f", "#127a80", "#FFD166"], ["#241a3d", "#4b3a8f", "#F7C948"], ["#2b1410", "#9a3b1f", "#FFE08A"]];
const svgEsc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (x, n) => (x.length > n ? x.slice(0, n - 1).replace(/[\s,–-]+\S*$/, "") + "…" : x);
function socialImage(day) {
  if (!Resvg) return null;
  const { fresh, pick } = socialPick(day);
  if (!fresh.length) return null;
  const dt = new Date(day + "T00:00:00Z");
  const [bg, mid, acc] = PALETTES[Math.floor(dt.getTime() / 86400000) % PALETTES.length];
  const jour = `${JOURS[dt.getUTCDay()]} ${fmt(day)}`;
  const nAf = fresh.filter(isAfrique).length, nTg = fresh.filter(isTogo).length;
  const sous = [nAf ? `${nAf} en Afrique` : "", nTg ? `${nTg} au Togo` : "", fresh.length - nAf - nTg > 0 ? `${fresh.length - nAf - nTg} à l'international` : ""].filter(Boolean).join(" · ");
  const rows = pick.slice(0, 4).map((o, i) => {
    const y = 300 + i * 64;
    return `<rect x="60" y="${y - 38}" width="1080" height="54" rx="12" fill="#ffffff" fill-opacity="0.08"/><circle cx="88" cy="${y - 11}" r="7" fill="${acc}"/><text x="110" y="${y - 2}" font-family="DejaVu Sans" font-weight="bold" font-size="25" fill="#ffffff">${svgEsc(cut(F(o, "titre"), 52))}</text><text x="1120" y="${y - 2}" text-anchor="end" font-family="DejaVu Sans" font-size="21" fill="${acc}">${svgEsc(cut(countryOf(o), 18))}</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset="0.65" stop-color="${bg}"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/><circle cx="1130" cy="40" r="190" fill="${acc}" fill-opacity="0.10"/>
<text x="60" y="78" font-family="DejaVu Sans" font-weight="bold" font-size="24" letter-spacing="3" fill="${acc}">OPPORTUNITÉ D'EMPLOIS</text>
<text x="60" y="140" font-family="DejaVu Sans" font-weight="bold" font-size="50" fill="#ffffff">${svgEsc(jour.charAt(0).toUpperCase() + jour.slice(1))}</text>
<text x="60" y="196" font-family="DejaVu Sans" font-size="30" fill="#ffffff"><tspan font-weight="bold" fill="${acc}">${fresh.length} nouvelle${fresh.length > 1 ? "s" : ""} offre${fresh.length > 1 ? "s" : ""}</tspan>${sous ? ` · ${svgEsc(sous)}` : ""}</text>
${rows}
${fresh.length > 4 ? `<text x="60" y="${300 + 4 * 64 - 4}" font-family="DejaVu Sans" font-size="22" fill="#dfeee8">+ ${fresh.length - 4} autre${fresh.length - 4 > 1 ? "s" : ""} offre${fresh.length - 4 > 1 ? "s" : ""} vérifiée${fresh.length - 4 > 1 ? "s" : ""} sur le site</text>` : ""}
<rect x="0" y="566" width="1200" height="64" fill="#000000" fill-opacity="0.25"/>
<text x="60" y="607" font-family="DejaVu Sans" font-size="23" fill="#ffffff">Offres vérifiées · lien officiel · postuler est gratuit</text>
<text x="1140" y="607" text-anchor="end" font-family="DejaVu Sans" font-weight="bold" font-size="25" fill="${acc}">opportunite-emplois.org</text>
</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, font: { fontFiles: ["fonts/DejaVuSans.ttf", "fonts/DejaVuSans-Bold.ttf"], loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
  const rel = `social/jour-${day}.png`;
  fs.mkdirSync(path.join(OUT, "social"), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), png);
  return `${SITE}/${rel}`;
}
function socialPost(day) {
  const { fresh, pick } = socialPick(day);
  if (!fresh.length) return null;
  const nTogo = fresh.filter(isTogo).length, nAf = fresh.filter(isAfrique).length;
  // Pas de parenthèses : LinkedIn les traite comme des caractères réservés
  const np = (x) => String(x).replace(/\(([a-zè]{1,6})\)/g, "·$1").replace(/\s*\(([^)]*)\)/g, " – $1").replace(/[()]/g, "");
  // Format optimisé pour LinkedIn/Facebook (analyse des pages concurrentes, déc. 2026) :
  // un seul lien (les posts remplis de liens externes sont moins diffusés), l'organisme dans chaque ligne,
  // une question qui invite à commenter, 3 hashtags.
  const org = (o) => np(String(o.organisme || "").split(" (")[0]);
  const lines = pick.map((o) => `🔹 ${np(o.titre)}${np(o.titre).toLowerCase().includes(org(o).toLowerCase()) ? "" : ` – ${org(o)}`}\n📍 ${np(o.pays)}${o.dateLimite ? ` · jusqu'au ${fmt(o.dateLimite)}` : ""}`);
  const titre = `Offres d'emploi du ${fmt(day)} : Afrique, Togo et international`;
  const detail = [nAf ? `${nAf} en Afrique` : "", nTogo ? `${nTogo} au Togo` : ""].filter(Boolean).join(" et ");
  const QUESTIONS = [
    "💬 Quel pays voulez-vous voir plus souvent dans notre sélection ? Dites-le en commentaire.",
    "💬 Vous cherchez dans quel domaine : santé, finance, logistique, ONG, informatique ? Répondez en commentaire.",
    "💬 Une de ces offres peut intéresser un ami : identifiez-le en commentaire.",
    "💬 Quelle est la plus grande difficulté dans vos candidatures : le CV, la lettre ou l'entretien ?",
    "💬 Vous avez déjà postulé à une ONG ou à une agence des Nations Unies ? Partagez votre conseil en commentaire.",
  ];
  const question = QUESTIONS[Math.floor(Date.parse(day + "T00:00:00Z") / 864e5) % QUESTIONS.length];
  const texte = `💼 ${fresh.length} nouvelle${fresh.length > 1 ? "s" : ""} offre${fresh.length > 1 ? "s" : ""} ce matin${detail ? `, dont ${detail}` : ""}\n\n` +
    `Emplois, stages et bourses vérifiés sur les sites officiels. La sélection du ${fmt(day)} :\n\n` +
    lines.join("\n\n") +
    `\n\n👉 Toutes les fiches, avec le lien officiel pour postuler : ${SITE}/\n\n` +
    `${question}\n\n` +
    `✅ Postuler est toujours gratuit : ne payez jamais de « frais de dossier ».\n\n` +
    `#EmploiAfrique #Recrutement #EmploiTogo`;
  return { day, titre, texte, lien: SITE + "/", guid: `oe-social-${day}`, heure: "06:00", image: socialImage(day) };
}
// Post « Outil CV avec IA » le mercredi et le samedi, à midi (UTC), avec l'image social-outil-cv.png.
// Trois textes en alternance : candidats, méthode pas à pas, recruteurs.
const CV_URL = `${SITE}/outil-cv/`;
const CV_POSTS = [
  { titre: "Votre CV passe-t-il les filtres des recruteurs ?", texte:
    `📄 Votre CV passe-t-il les filtres des recruteurs ?\n\nAvec l'outil CV avec IA d'Opportunité d'Emplois :\n` +
    `✅ importez votre CV : il est relu et remis en forme proprement\n` +
    `✅ collez une offre : l'IA repère les compétences demandées et adapte votre CV\n` +
    `✅ obtenez une lettre de motivation adaptée à l'employeur\n` +
    `✅ préparez votre entretien avec les questions les plus probables\n` +
    `✅ traduisez votre CV pour postuler à l'international\n\n` +
    `🎁 3 essais gratuits par jour, sans inscription.\n👉 ${CV_URL}\n\n` +
    `L'outil n'invente rien : il met en valeur ce que vous avez réellement fait. Relisez toujours le résultat avant de l'envoyer.\n\n` +
    `#CV #LettreDeMotivation #EmploiTogo #Recrutement #IA #Afrique` },
  { titre: "Adapter son CV à une offre en 5 minutes", texte:
    `🎯 Comment adapter votre CV à une offre en 5 minutes ?\n\n` +
    `1️⃣ Ouvrez une offre sur opportunite-emplois.org et copiez la description du poste\n` +
    `2️⃣ Ouvrez notre outil CV avec IA et collez-la avec votre CV\n` +
    `3️⃣ L'IA repère les compétences demandées et met en avant vos expériences les plus proches\n` +
    `4️⃣ Elle rédige une lettre de motivation adaptée à l'employeur\n` +
    `5️⃣ Relisez, corrigez avec vos propres mots, puis postulez par le lien officiel\n\n` +
    `🎁 3 essais gratuits par jour, sans inscription.\n👉 ${CV_URL}\n\n` +
    `#CV #Candidature #EmploiTogo #Stage #Afrique #IA` },
  { titre: "Recruteurs : triez vos candidatures avec l'IA", texte:
    `👔 Recruteurs, RH, ONG et cabinets : vous recevez des dizaines de CV pour un seul poste ?\n\n` +
    `L'espace recruteur de notre outil CV avec IA :\n` +
    `✅ analyse votre fiche de poste et en extrait les critères clés\n` +
    `✅ donne à chaque CV un score de correspondance avec le poste\n` +
    `✅ propose un classement et une recommandation pour chaque candidat\n\n` +
    `Vous gardez la décision finale : l'outil vous fait gagner du temps sur le premier tri.\n\n` +
    `🎁 3 essais gratuits par jour.\n👉 ${CV_URL}\n\n` +
    `#Recrutement #RH #RessourcesHumaines #Togo #ONG #IA` },
];
function cvPosts() {
  const out = [];
  const d = new Date(data.maj + "T00:00:00Z");
  for (let k = 0; k < 8 && out.length < 2; k++) {
    const x = new Date(d.getTime() - k * 86400000);
    if (x.getUTCDay() !== 3 && x.getUTCDay() !== 6) continue;
    const day = x.toISOString().slice(0, 10);
    const n = Math.floor(x.getTime() / 86400000 / 7) * 2 + (x.getUTCDay() === 6 ? 1 : 0);
    const v = CV_POSTS[n % CV_POSTS.length];
    out.push({ day, titre: v.titre, texte: v.texte, lien: CV_URL, guid: `oe-social-cv-${day}`, heure: "12:00", image: `${SITE}/social-outil-cv.png` });
  }
  return out;
}
// Post « Emplois avec visa » le lundi à midi (UTC). Pas de liste d'offres dans le texte : les conditions de
// Himalayas interdisent de faire passer leurs offres par un flux, et celles d'Adzuna de publier des chiffres
// tirés de leurs offres. Le post donne un conseil tiré d'un de nos guides et renvoie vers la rubrique.
const VISA_URL = `${SITE}/emplois-avec-visa/`;
const VISA_POSTS = [
  { guide: "visa-skilled-worker-royaume-uni", titre: "Travailler au Royaume-Uni avec un visa parrainé", texte:
    `🇬🇧 Travailler au Royaume-Uni avec un visa parrainé : ce qu'il faut savoir\n\n` +
    `✅ Il faut une offre d'un employeur agréé par le Home Office (la liste des employeurs agréés est publique sur gov.uk)\n` +
    `✅ L'employeur vous délivre un « certificate of sponsorship », puis vous demandez le visa en ligne\n` +
    `✅ Un niveau d'anglais B2 est exigé et la plupart des postes doivent être de niveau licence\n` +
    `❌ Aucun recruteur ne peut vous vendre ce certificat : c'est illégal\n\n` +
    `👉 Les offres avec visa parrainé, mises à jour chaque matin, avec le salaire en FCFA : ${VISA_URL}\n\n` +
    `💬 Quel pays rêvez-vous de rejoindre pour travailler ? Dites-le en commentaire.\n\n` +
    `#VisaTravail #RoyaumeUni #EmploiAfrique` },
  { guide: "eimt-canada-offre-emploi-visa", titre: "Canada : l'EIMT expliquée simplement", texte:
    `🇨🇦 Une offre d'emploi au Canada vous demande une « EIMT » ? Voici comment ça marche\n\n` +
    `1️⃣ L'employeur canadien demande l'EIMT au gouvernement et paie lui-même les frais de 1 000 $\n` +
    `2️⃣ Si l'EIMT est accordée, il vous envoie la lettre et le numéro d'EIMT\n` +
    `3️⃣ Vous demandez votre permis de travail en ligne sur le site d'IRCC\n\n` +
    `⚠️ La loi interdit à l'employeur de vous faire payer l'EIMT. Celui qui vous demande de l'argent pour une EIMT vous arnaque.\n\n` +
    `👉 Notre guide et les offres avec visa : ${VISA_URL}\n\n` +
    `#Canada #EIMT #EmploiAfrique` },
  { guide: "carte-bleue-europeenne-travailler-europe", titre: "La carte bleue européenne pour les diplômés africains", texte:
    `🇪🇺 Diplômé·e avec une offre d'emploi en Europe ? La carte bleue européenne peut être votre visa\n\n` +
    `✅ Un diplôme de l'enseignement supérieur (ou une expérience prouvée dans l'informatique)\n` +
    `✅ Un contrat d'au moins 6 mois avec un salaire au-dessus du seuil du pays\n` +
    `✅ En Allemagne en 2026 : 50 700 € bruts par an, ou 45 934 € pour les métiers en pénurie et les jeunes diplômés\n\n` +
    `👉 Les offres d'employeurs européens qui parrainent un visa : ${VISA_URL}\n\n` +
    `✅ La demande se fait à l'ambassade ou au centre de visas officiel, jamais par une agence qui « garantit » le visa.\n\n` +
    `#CarteBleue #Allemagne #EmploiAfrique` },
  { guide: "visa-travail-golfe-emirats-qatar-arabie", titre: "Travailler aux Émirats, au Qatar ou en Arabie saoudite sans se faire piéger", texte:
    `🌙 Travailler dans le Golfe (Dubaï, Doha, Riyad) : les règles qui vous protègent\n\n` +
    `✅ C'est l'employeur qui demande et paie votre visa de travail\n` +
    `✅ Aux Émirats et au Qatar, il est interdit de faire payer des frais de recrutement au travailleur\n` +
    `✅ Votre passeport vous appartient : personne n'a le droit de le garder\n` +
    `❌ Méfiez-vous des « agents » qui demandent de l'argent pour un contrat ou un billet\n\n` +
    `👉 Guide complet et offres avec visa parrainé : ${VISA_URL}\n\n` +
    `#Dubai #Qatar #EmploiAfrique` },
];
function visaPosts() {
  const out = [];
  const d0 = new Date(data.maj + "T00:00:00Z");
  for (let k = 0; k < 8 && !out.length; k++) {
    const x = new Date(d0.getTime() - k * 86400000);
    if (x.getUTCDay() !== 1) continue;
    const day = x.toISOString().slice(0, 10);
    const v = VISA_POSTS[Math.floor(x.getTime() / 86400000 / 7) % VISA_POSTS.length];
    if (!articles.some((a) => a.slug === v.guide)) continue;
    out.push({ day, titre: v.titre, texte: v.texte, lien: VISA_URL, guid: `oe-social-visa-${day}`, heure: "12:00", image: null });
  }
  return out;
}
const socialDays = [...new Set(open.map((o) => o.publie).filter((x) => x && x <= data.maj))].sort().reverse().slice(0, 5);
const socialItems = socialDays.map(socialPost).filter(Boolean);
const feedItems = [...socialItems, ...cvPosts(), ...visaPosts()].sort((a, b) => (b.day + b.heure).localeCompare(a.day + a.heure));
write("social.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${xmlEsc(NAME)} – publications du jour</title><link>${SITE}/</link><description>Le post quotidien pour LinkedIn et Facebook.</description><language>fr</language>
${feedItems.map((it) => `<item><title>${xmlEsc(it.titre)}</title><link>${it.lien}</link><guid isPermaLink="false">${it.guid}</guid><pubDate>${new Date(`${it.day}T${it.heure}:00Z`).toUTCString()}</pubDate>${it.image ? `<enclosure url="${it.image}" type="image/png" length="0"/>` : ""}<description>${xmlEsc(it.texte)}</description></item>`).join("\n")}
</channel></rss>
`);
if (socialItems[0]) write("social.txt", socialItems[0].texte);

const urls = [
  ...["/", "/bourses/", "/emplois/", "/stages/", "/formations/", "/concours/", "/consultances/", "/ong/", "/guides/"].map((u) => [u, data.maj, true]),
  ...["/a-propos/", "/contact/", "/confidentialite/"].map((u) => [u, null, true]),
  // Plan du site : seulement les offres ouvertes (les offres clôturées sont en noindex)
  ...all.filter(isOpen).map((o) => [`/offres/${o.id}/`, o.publie, true]),
  ...articles.map((a) => [`/guides/${a.slug}/`, a.date, false]),
  ["/international/", data.maj, true],
  ["/emplois-avec-visa/", VISA.maj || data.maj, true],
  ["/outil-cv/", data.maj, true],
  ...(PROG.length ? [["/etranger/", data.maj, true], ...PROG.map((p) => [`/etranger/${p.slug}/`, data.maj, true])] : []),
  ...COUNTRY_PAGES.map((c) => [`/pays/${c.slug}/`, data.maj, true]),
  ["/recruteurs/", data.maj, true],
  ...RECRUITER_PAGES.map((r) => [`/recruteurs/${r.slug}/`, data.maj, true]),
];
const alts = (u) => `<xhtml:link rel="alternate" hreflang="fr" href="${SITE}${u}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}${enPath(u)}"/>`;
const entries = urls.flatMap(([u, dt, both]) => {
  const lm = dt ? `<lastmod>${dt}</lastmod>` : "";
  return both ? [`<url><loc>${SITE}${u}</loc>${lm}${alts(u)}</url>`, `<url><loc>${SITE}${enPath(u)}</loc>${lm}${alts(u)}</url>`] : [`<url><loc>${SITE}${u}</loc>${lm}</url>`];
});
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`);
// Robots des assistants IA (ChatGPT, Claude, Perplexity, Gemini, Copilot…) : bienvenus, avec les mêmes exclusions que les autres
const AI_BOTS = ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User", "ClaudeBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Bingbot", "DuckAssistBot", "MistralAI-User"];
write(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
write("robots.txt", `User-agent: *\nAllow: /\nDisallow: /whatsapp/\nDisallow: /o/\n\n# Assistants IA : bienvenus\n${AI_BOTS.map((b) => `User-agent: ${b}`).join("\n")}\nAllow: /\nDisallow: /whatsapp/\nDisallow: /o/\n\n# Audit OpenSEO : la limite de pages va aux pages françaises (la version /en/ est leur traduction)\nUser-agent: OpenSEO-Audit\nDisallow: /en/\nDisallow: /whatsapp/\nDisallow: /o/\n\nSitemap: ${SITE}/sitemap.xml\n`);
// llms.txt : résumé du site pour les moteurs de réponse IA (recommandation geo-optimizer / seo-geo)
{
  const LANG0 = LANG; LANG = "fr";
  const togo = open.filter((o) => /togo/i.test(o.pays || ""));
  const ligne = (o) => `- [${F(o, "titre")} – ${o.organisme}](${SITE}/offres/${o.id}/) : ${o.pays}${o.dateLimite ? `, date limite ${fmt(o.dateLimite)}` : ""}`;
  write("llms.txt", `# ${NAME}

> Site gratuit d'offres d'emploi, de stages, de bourses d'études et de postes dans les ONG et les agences des Nations Unies, pour les jeunes et les professionnels du Togo, d'Afrique francophone et pour l'international. Chaque offre est vérifiée et renvoie vers l'annonce officielle. Mis à jour chaque matin (dernière mise à jour : ${fmt(data.maj)}). ${open.length} offres ouvertes.

## Pages principales
- [Offres d'emploi au Togo](${SITE}/pays/togo/) : ${togo.length} offres ouvertes au Togo
- [Emplois à l'international](${SITE}/international/) : postes ouverts à toutes les nationalités
- [Emplois avec visa parrainé](${SITE}/emplois-avec-visa/) : offres d'employeurs qui annoncent un parrainage de visa (Royaume-Uni, États-Unis, Canada, Europe, Golfe), salaires en FCFA
- [Travailler à l'étranger](${SITE}/etranger/) : offres et programmes officiels d'immigration (Canada, Québec, Allemagne, Luxembourg, France, Belgique, Royaume-Uni, Portugal)
- [Emplois dans les ONG](${SITE}/ong/)
- [Bourses d'études](${SITE}/bourses/) · [Stages](${SITE}/stages/) · [Formations](${SITE}/formations/) · [Emplois](${SITE}/emplois/)
- [Outil CV avec IA](${SITE}/outil-cv/)
- [English version](${SITE}/en/)

## Guides
${articles.map((a) => `- [${a.titre}](${SITE}/guides/${a.slug}/) : ${a.resume}`).join("\n")}

## Offres au Togo
${togo.slice(0, 40).map(ligne).join("\n")}

## Règles
- Postuler est toujours gratuit ; aucune offre publiée ne demande de payer.
- Contact : ${SITE}/contact/
`);
  LANG = LANG0;
}
if (ADSENSE) write("ads.txt", `google.com, ${ADSENSE.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`);

const nEn = open.filter(hasEN).length;
console.log(`Site construit : ${open.length} offres ouvertes / ${all.length} au total, ${articles.length} guides, ${entries.length} pages dans le plan du site (FR + EN). Offres ouvertes traduites en anglais : ${nEn}/${open.length}.`);
