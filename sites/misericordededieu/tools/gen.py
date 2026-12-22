# -*- coding: utf-8 -*-
import os, re, sys, json, html, glob
sys.path.insert(0, os.path.dirname(__file__))
from content import DAYS, psaume91_body, prayer, horaire, v

G = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
SITE = "https://misericordededieu.com"
STYLE = open(os.path.join(G, "style.txt")).read().replace("</style>", """
  .prayer { background: var(--bg-card); border: 1px solid rgba(201,168,76,0.25); border-radius: 14px; padding: 24px 26px; margin: 22px 0 28px; }
  .prayer h3 { color: var(--gold); font-size: 17px; margin-bottom: 12px; }
  .prayer p { color: var(--text-light) !important; }
  ul.horaire { list-style: none; margin: 0 0 24px !important; border-left: 2px solid rgba(201,168,76,0.35); padding-left: 16px; }
  ul.horaire li { margin-bottom: 10px; }
  .psalm { background: rgba(201,168,76,0.05); border-radius: 12px; padding: 20px 22px; margin-bottom: 22px; }
  .psalm p.vs { color: var(--text-light) !important; font-style: italic; margin-bottom: 8px !important; font-size: 15px !important; }
  .psalm sup { color: var(--gold); font-style: normal; font-weight: 700; margin-right: 4px; }
  table.semaine { width: 100%; border-collapse: collapse; margin: 10px 0 26px; font-size: 15px; }
  table.semaine th, table.semaine td { text-align: left; padding: 10px 8px; border-bottom: 1px solid rgba(255,255,255,0.08); color: var(--text-muted); vertical-align: top; }
  table.semaine th { color: var(--gold); font-size: 13px; text-transform: uppercase; letter-spacing: .5px; }
  table.semaine td a { font-weight: 700; }
  tr.today td { background: rgba(201,168,76,0.08); }
  .today-box { background: var(--bg-card); border: 1px solid var(--gold); border-radius: 14px; padding: 20px 24px; margin: 0 0 32px; }
  .today-box p { margin: 0 !important; color: var(--text-light) !important; }
  .daynav { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 30px; }
  .daynav a { border: 1px solid rgba(201,168,76,0.35); border-radius: 20px; padding: 4px 12px; font-size: 13px; text-decoration: none; }
  .daynav a.on { background: var(--gold); color: #0D1B3E; }
  @media (max-width: 560px) { nav { padding: 16px 18px; } table.semaine { font-size: 14px; } }
</style>""")
FOOTER = open(os.path.join(G, "footer.txt")).read().replace('<a href="/prieres">Prières</a>', '<a href="/programme">Programme de prière</a>\n  · <a href="/prieres">Prières</a>')
ADS = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9452279158712237"\n     crossorigin="anonymous"></script>'
DATE_ISO, DATE_FR = "2026-12-14", "14 décembre 2026"
AUTHOR = "Évangéliste KOSSI Kodjovi Soke"

def esc(s): return html.escape(s, quote=True)

def page(path, title, desc, body, back=("/programme", "← Programme de prière"), ld_type="Article", extra_ld=None, crumbs=None):
    url = SITE + path
    full = title if len(title + " | Miséricorde de DIEU") > 60 else title + " | Miséricorde de DIEU"
    ld = ({"@context": "https://schema.org", "@type": ld_type, "headline": title, "description": desc,
          "datePublished": DATE_ISO, "dateModified": DATE_ISO, "inLanguage": "fr",
          "author": {"@type": "Person", "name": AUTHOR}, "publisher": {"@type": "Organization", "name": "Miséricorde de DIEU"},
          "mainEntityOfPage": {"@type": "WebPage", "@id": url}}
          if ld_type == "Article" else {"@context": "https://schema.org", "@type": ld_type, "name": title, "description": desc, "url": url, "inLanguage": "fr"})
    lds = [ld]
    if crumbs:
        lds.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + p} for i, (n, p) in enumerate(crumbs)]})
    lds += extra_ld or []
    ldhtml = "\n".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in lds)
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{esc(full)}</title>
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta name="description" content="{esc(desc)}" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Miséricorde de DIEU" />
<meta property="og:locale" content="fr_FR" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="{esc(title)}" />
<meta property="og:description" content="{esc(desc)}" />
<meta property="og:image" content="{SITE}/og.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{esc(title)}" />
<meta name="twitter:description" content="{esc(desc)}" />
<meta name="twitter:image" content="{SITE}/og.jpg" />
{ldhtml}
{ADS}
{STYLE}
</head>
<body>

<nav>
  <a class="brand" href="/">MISÉRICORDE DE DIEU</a>
  <a class="back" href="{back[0]}">{back[1]}</a>
</nav>

<main>
{body}
</main>

{FOOTER}

</body>
</html>
"""

def daynav(cur=None):
    return '<div class="daynav">' + "".join(
        f'<a href="/programme/{d["slug"]}"{" class=on" if d["slug"] == cur else ""}>{d["jour"]}</a>' for d in DAYS) + "</div>"

written = []
def write(rel, s):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(s)
    written.append(rel)

# Pages des jours
for i, d in enumerate(DAYS):
    prev, nxt = DAYS[i - 1], DAYS[(i + 1) % 7]
    links = "".join(f'<li><a href="{h}">{esc(t)}</a></li>' for h, t in d["links"])
    body = f"""  <article class="entry">
    <span class="entry-date">Programme de la semaine</span>
    <span class="theme-tag">{d['jour']} · {d['theme']}</span>
    <h1>{esc(d['title'])}</h1>
    <p class="byline">Programme proposé par le ministère Miséricorde de DIEU</p>
    {daynav(d['slug'])}
    {''.join(d['body'])}
    <h2>Pour aller plus loin</h2>
    <ul>{links}<li><a href="/programme">Le programme complet de la semaine</a></li></ul>
    <div class="divider"></div>
    <p style="font-size:14px;font-style:italic">Textes bibliques cités selon la version Louis Segond 1910. Les prières de ce programme sont proposées comme un guide : priez-les avec vos propres mots dès que vous le pouvez.</p>
  </article>
  <div class="pager"><a href="/programme/{prev['slug']}">← {prev['jour']} : {prev['theme']}</a><a href="/programme/{nxt['slug']}" style="text-align:right">{nxt['jour']} : {nxt['theme']} →</a></div>"""
    write(f"programme/{d['slug']}.html", page(f"/programme/{d['slug']}", d["title"], d["desc"], body,
          crumbs=[("Accueil", "/"), ("Programme de prière", "/programme"), (d["jour"], f"/programme/{d['slug']}")]))

# Page centrale
rows = "".join(f'<tr data-day="{(i + 1) % 7}"><td><a href="/programme/{d["slug"]}">{d["jour"]}</a></td><td>{d["theme"]}</td></tr>' for i, d in enumerate(DAYS))
hub_title = "Programme de prière quotidien et hebdomadaire"
hub_desc = "Un programme de prière pour chaque jour : protection, délivrance, famille, travail, combat spirituel, action de grâce et adoration, avec prières rédigées."
hub_body = f"""  <article class="entry">
    <span class="theme-tag">Programme</span>
    <h1>Programme de prière : chaque jour et chaque semaine</h1>
    <p class="lead">Prier « quand on peut » finit souvent par ne plus prier du tout. Ce programme donne à chaque jour de la semaine un thème, des versets, une courte méditation et des prières rédigées pour le matin et le soir. Il se suit seul, en couple ou en famille, et ne demande au départ que quinze minutes par jour.</p>
    <div class="today-box" id="today"><p>Choisissez un jour ci-dessous pour commencer.</p></div>
    <h2>Le rythme de chaque jour</h2>
    <p>Daniel priait trois fois par jour (Daniel 6 : 10), et David écrivait : « Le soir, le matin, et à midi, je soupire et je gémis, et il entendra ma voix » (Psaume 55 : 17). Le programme reprend ces trois moments, qui correspondent aussi à trois des huit veilles de prière enseignées dans ce ministère.</p>
    {horaire([("Le matin (vers 6h)", "10 minutes : le verset du jour, la prière du matin, et la remise de la journée à Dieu."),
              ("À midi", "1 à 2 minutes : un arrêt, une phrase de prière, une déclaration courte. Même au travail, c'est possible."),
              ("Le soir (vers 21h)", "5 à 10 minutes : action de grâce pour la journée, prière du soir, protection de la maison avant le sommeil.")])}
    <h2>Le programme de la semaine</h2>
    <table class="semaine"><thead><tr><th>Jour</th><th>Thème</th></tr></thead><tbody>{rows}</tbody></table>
    <h2>Le rythme du mois</h2>
    <ul>
      <li><strong>Le premier jour du mois</strong> : consacrer le mois entier à Dieu, avec la prière du lundi, et noter trois sujets pour le mois.</li>
      <li><strong>Un vendredi par mois</strong> : une veillée de nuit (minuit à 1h), préparée à l'avance. Voir <a href="/enseignements/tenir-une-veillee-sans-sepuiser">comment tenir une veillée sans s'épuiser</a>.</li>
      <li><strong>Un jour de jeûne par mois</strong>, si votre santé le permet : jusqu'à 15h, avec de l'eau, en consacrant les repas sautés à la prière. Les personnes malades, enceintes ou sous traitement doivent demander l'avis d'un médecin.</li>
      <li><strong>Le dernier samedi du mois</strong> : relire le carnet de réponses et rendre grâce pour le mois écoulé.</li>
    </ul>
    <h2>Comment commencer sans abandonner</h2>
    <p>La plupart des programmes de prière échouent pour une seule raison : on en fait trop, trop vite. Voici une progression sur quatre semaines.</p>
    <ul>
      <li><strong>Semaine 1</strong> : seulement la prière du matin, chaque jour, avec le thème du jour.</li>
      <li><strong>Semaine 2</strong> : ajouter la prière du soir.</li>
      <li><strong>Semaine 3</strong> : ajouter l'arrêt de midi et le point d'action du jour.</li>
      <li><strong>Semaine 4</strong> : ajouter la lecture d'un chapitre de la Bible par jour, et, si vous le souhaitez, votre première veillée du vendredi.</li>
    </ul>
    <p>Si vous manquez un jour, ne recommencez pas tout depuis le début : reprenez simplement au jour où vous êtes. Dieu regarde la fidélité dans la durée, pas la perfection d'une semaine.</p>
    <h2>Trois règles qui traversent tout le programme</h2>
    <ul>
      <li><strong>On ne prie contre aucune personne.</strong> On prie pour les gens et contre les œuvres des ténèbres. Voir <a href="/enseignements/pourquoi-je-refuse-de-prier-contre-une-personne">pourquoi je refuse de prier contre une personne</a>.</li>
      <li><strong>La prière ne remplace ni le médecin, ni le travail, ni l'assemblée.</strong> Elle les accompagne.</li>
      <li><strong>Les prières rédigées sont un guide.</strong> Dès que vous le pouvez, priez avec vos propres mots.</li>
    </ul>
    <div class="divider"></div>
    <p style="font-size:14px;font-style:italic">Textes bibliques cités selon la version Louis Segond 1910. Pour prier en vidéo, rejoignez la chaîne <a href="https://www.youtube.com/channel/UC7iMNhxC_LV6hUlZhu3qFQw" target="_blank" rel="noopener">Autel de Prière</a>.</p>
  </article>
<script>
(function(){{var d=new Date().getDay();var r=document.querySelector('tr[data-day="'+d+'"]');if(!r)return;r.className='today';var a=r.querySelector('a');var t=r.children[1].textContent;
document.getElementById('today').innerHTML='<p><strong>Aujourd\\u2019hui, '+a.textContent.toLowerCase()+'</strong> : '+t+'. <a href="'+a.getAttribute('href')+'">Ouvrir le programme du jour \\u2192</a></p>';}})();
</script>"""
howto = {"@context": "https://schema.org", "@type": "ItemList", "name": "Programme de prière de la semaine",
         "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": f"{d['jour']} : {d['theme']}", "url": f"{SITE}/programme/{d['slug']}"} for i, d in enumerate(DAYS)]}
write("programme.html", page("/programme", hub_title, hub_desc, hub_body, back=("/", "← Retour au site"), extra_ld=[howto],
      crumbs=[("Accueil", "/"), ("Programme de prière", "/programme")]))

# Psaume 91
p91_title = "Psaume 91 : prière de protection, texte et explication"
p91_desc = "Le Psaume 91 en entier (Louis Segond), son explication verset par verset, comment prier avec lui pour la protection, et une prière de protection rédigée."
p91 = f"""  <article class="entry">
    <span class="entry-date">{DATE_FR}</span>
    <span class="theme-tag">Enseignement</span>
    <h1>{esc(p91_title)}</h1>
    <p class="byline">par {AUTHOR}</p>
    {''.join(psaume91_body())}
    <div class="divider"></div>
    <p style="font-size:14px;font-style:italic">Textes cités selon la version Louis Segond 1910.</p>
  </article>
  <div class="pager"><a href="/enseignements">← Tous les enseignements</a><a href="/programme" style="text-align:right">Programme de prière de la semaine →</a></div>"""
write("enseignements/psaume-91-priere-de-protection.html", page("/enseignements/psaume-91-priere-de-protection", p91_title, p91_desc, p91,
      back=("/enseignements", "← Tous les enseignements"), crumbs=[("Accueil", "/"), ("Enseignements", "/enseignements"), ("Psaume 91", "/enseignements/psaume-91-priere-de-protection")]))

# Articles hebdomadaires : ../articles/<slug>.html, première ligne <!--{"titre","description","resume","date"}-->
ARTICLES = []
ART_DIR = os.path.join(G, "..", "articles")
for f in sorted(glob.glob(os.path.join(ART_DIR, "*.html"))):
    raw = open(f).read()
    m = re.match(r"<!--(\{.*?\})-->\s*", raw, re.S)
    meta = json.loads(m.group(1)); body_html = raw[m.end():]
    slug = os.path.splitext(os.path.basename(f))[0]
    d_iso = meta["date"]
    mois = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"]
    y, mo, dd = d_iso.split("-"); d_fr = f"{int(dd)} {mois[int(mo)-1]} {y}"
    assert len(meta["titre"]) <= 60 and len(meta["description"]) <= 158, slug
    art = f"""  <article class="entry">
    <span class="entry-date">{d_fr}</span>
    <span class="theme-tag">Prière</span>
    <h1>{esc(meta['titre'])}</h1>
    <p class="byline">Ministère Miséricorde de DIEU</p>
    {body_html}
    <h2>Pour aller plus loin</h2>
    <ul><li><a href="/programme">Le programme de prière de la semaine</a></li><li><a href="/enseignements/psaume-91-priere-de-protection">Psaume 91 : prière de protection</a></li><li><a href="/prieres">Sept prières de combat spirituel</a></li></ul>
    <div class="divider"></div>
    <p style="font-size:14px;font-style:italic">Textes bibliques cités selon la version Louis Segond 1910.</p>
  </article>
  <div class="pager"><a href="/enseignements">← Tous les enseignements</a><a href="/programme" style="text-align:right">Programme de prière de la semaine →</a></div>"""
    html_page = page(f"/enseignements/{slug}", meta["titre"], meta["description"], art, back=("/enseignements", "← Tous les enseignements"),
                     crumbs=[("Accueil", "/"), ("Enseignements", "/enseignements"), (meta["titre"], f"/enseignements/{slug}")])
    html_page = html_page.replace(f'"datePublished": "{DATE_ISO}", "dateModified": "{DATE_ISO}"', f'"datePublished": "{d_iso}", "dateModified": "{d_iso}"')
    html_page = html_page.replace(f'"name": "{AUTHOR}"', '"name": "Ministère Miséricorde de DIEU"')
    write(f"enseignements/{slug}.html", html_page)
    ARTICLES.append((slug, meta, d_fr, d_iso))

# --- Mises à jour des pages existantes ---
def patch(rel, fn):
    p = os.path.join(OUT, rel); s = open(p).read(); n = fn(s)
    if n != s: open(p, "w").write(n); written.append(rel + " (maj)")

# Motion design : feuille motion.css sur toutes les pages
for f in glob.glob(os.path.join(OUT, "**/*.html"), recursive=True):
    rel = os.path.relpath(f, OUT)
    if rel.startswith("google"): continue
    patch(rel, lambda s: s if "/motion.css" in s else s.replace("</head>", '<link rel="stylesheet" href="/motion.css" />\n</head>', 1))

# Pied de page : lien Programme partout
for f in glob.glob(os.path.join(OUT, "**/*.html"), recursive=True):
    rel = os.path.relpath(f, OUT)
    patch(rel, lambda s: s if '/programme">Programme' in s else s.replace('<a href="/prieres">Prières</a>', '<a href="/programme">Programme de prière</a>\n  · <a href="/prieres">Prières</a>', 1))

# Accueil : lien de menu + section « Programme du jour »
section = """<section id="programme-accueil">
  <div class="section-tag">Programme de prière</div>
  <h2 class="section-title">Un thème de prière pour chaque jour</h2>
  <p class="section-desc">Lundi la protection, mardi la délivrance, mercredi la famille, jeudi le travail, vendredi le combat spirituel et la veillée, samedi l'action de grâce, dimanche l'adoration : un programme structuré avec versets, méditation et prières rédigées pour le matin et le soir.</p>
  <p class="section-desc" id="prog-today" style="margin-top:8px"></p>
  <div class="hero-cta" style="margin-top:18px"><a class="btn-primary" href="/programme">Voir le programme de la semaine</a></div>
</section>
<script>
(function(){var j=[["dimanche","Adoration, Parole et communion"],["lundi","Consécration et protection"],["mardi","Délivrance et liberté"],["mercredi","Famille et maison"],["jeudi","Travail, provision et sagesse"],["vendredi","Combat spirituel et veillée"],["samedi","Action de grâce et témoignage"]][new Date().getDay()];
var e=document.getElementById('prog-today');if(e)e.innerHTML='<strong style="color:var(--gold)">Aujourd\\u2019hui, '+j[0]+'</strong> : '+j[1]+'. <a href="/programme/'+j[0]+'" style="color:var(--gold);font-weight:700">Prier maintenant \\u2192</a>';})();
</script>

<section id="enseignements-accueil">"""
def home(s):
    if 'id="programme-accueil"' not in s:
        s = s.replace('<section id="enseignements-accueil">', section, 1)
    if "<a href='/programme'>" not in s:
        s = s.replace("    <a href='/prieres'>Prières</a>", "    <a href='/programme'>Programme</a>\n    <a href='/prieres'>Prières</a>", 1)
    return s
patch("index.html", home)

# Liste des enseignements : Psaume 91 en tête
def ens(s):
    if "psaume-91-priere-de-protection" in s: return s
    item = f"""<li>
      <span class="meta">{DATE_FR}</span>
      <h2><a href="/enseignements/psaume-91-priere-de-protection">{esc(p91_title)}</a></h2>
      <p>Le texte complet du Psaume 91, son explication verset par verset et une prière de protection rédigée.</p>
    </li>
    <li>"""
    return s.replace("<li>", item, 1) if '<ul class="archive">' in s else s
patch("enseignements.html", ens)
for slug, meta, d_fr, d_iso in ARTICLES:
    def ens_a(s, slug=slug, meta=meta, d_fr=d_fr):
        if f"/enseignements/{slug}\"" in s: return s
        item = f"""<li>
      <span class="meta">{d_fr}</span>
      <h2><a href="/enseignements/{slug}">{esc(meta['titre'])}</a></h2>
      <p>{esc(meta['resume'])}</p>
    </li>
    <li>"""
        return s.replace("<li>", item, 1)
    patch("enseignements.html", ens_a)

# Sitemap
def sm(s):
    urls = [f"/enseignements/{a[0]}" for a in ARTICLES] + ["/programme"] + [f"/programme/{d['slug']}" for d in DAYS] + ["/enseignements/psaume-91-priere-de-protection"]
    add = "".join(f"<url><loc>{SITE}{u}</loc><lastmod>{DATE_ISO}</lastmod></url>\n" for u in urls if f"<loc>{SITE}{u}</loc>" not in s)
    return s.replace("</urlset>", add + "</urlset>")
patch("sitemap.xml", sm)

print("\n".join(written))
