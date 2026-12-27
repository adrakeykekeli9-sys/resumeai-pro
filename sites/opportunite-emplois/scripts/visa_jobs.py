"""Rubrique « Emplois avec visa » : collecte les offres dont l'annonce propose un parrainage de visa.

Sources (API publiques, conditions lues le 27/12/2026) :
- Himalayas (gratuit, sans clé) : on garde un lien visible vers Himalayas, le bouton « Postuler » utilise
  applicationLink tel quel, aucune donnée structurée JobPosting, offres expirées retirées.
- Jobicy (gratuit, sans clé) : on garde l'URL canonique Jobicy, une seule synchronisation par jour.
- Adzuna (clé gratuite) : seulement si ADZUNA_APP_ID et ADZUNA_APP_KEY existent. Logo Adzuna obligatoire
  à côté de chaque offre, pas de description complète.
- Reed (Royaume-Uni, clé gratuite) : seulement si REED_API_KEY existe. Lien visible vers l'annonce Reed.
- Registre officiel des employeurs agréés du Home Office (gov.uk, licence Open Government v3) : sert à marquer
  les offres du Royaume-Uni dont l'employeur a bien une licence de parrainage « Skilled Worker ».
- Arbeitnow : désactivé par défaut, car son auteur demande un forfait pour l'usage commercial (site avec
  publicité). Mettre ARBEITNOW_OK=1 seulement après accord avec Arbeitnow.

Une offre n'est gardée que si son texte annonce clairement un parrainage de visa ET ne contient aucune
phrase qui le refuse (« no visa sponsorship », « must have the right to work »…).
Le salaire est converti en FCFA (taux BCE du jour via frankfurter.app ; 1 € = 655,957 FCFA, parité fixe).

Usage : python3 -I scripts/visa_jobs.py            (depuis sites/opportunite-emplois)
        python3 -I scripts/visa_jobs.py --fixtures dossier   (test hors ligne avec des réponses enregistrées)
Écrit data/visa.json. Si une source ne répond pas, ses offres de la veille sont gardées (au plus 3 jours).
"""
import datetime as dt
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
SORTIE = os.path.join(RACINE, "data", "visa.json")
UA = "OpportuniteEmploisBot/1.0 (+https://opportunite-emplois.org/contact/)"
AUJ = dt.datetime.now(dt.timezone.utc).date()
AUJS = AUJ.isoformat()
MAX_AGE_JOURS = 30
GARDE_JOURS = 3
EUR_XOF = 655.957
FIXTURES = None


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get_json(url, essais=3, auth=None):
    if FIXTURES is not None:
        nom = re.sub(r"[^a-z0-9]+", "_", url.lower())[:150] + ".json"
        f = os.path.join(FIXTURES, nom)
        if not os.path.exists(f):
            log("  (fixture absente)", nom)
            return None
        with open(f, encoding="utf-8") as fh:
            return json.load(fh)
    for k in range(essais):
        cmd = ["curl", "-sL", "-m", "40", "-A", UA, "-H", "Accept: application/json"]
        if auth:
            cmd += ["-u", auth + ":"]
        r = subprocess.run(cmd + [url], capture_output=True, text=True, errors="ignore")
        try:
            return json.loads(r.stdout)
        except ValueError:
            time.sleep(5 * (k + 1))
    log("  échec :", url.split("?")[0])
    return None


def get_texte(url, auth=None):
    if FIXTURES is not None:
        nom = re.sub(r"[^a-z0-9]+", "_", url.lower())[:150] + ".txt"
        f = os.path.join(FIXTURES, nom)
        return open(f, encoding="utf-8", errors="ignore").read() if os.path.exists(f) else ""
    cmd = ["curl", "-sL", "-m", "120", "-A", UA, url]
    r = subprocess.run(cmd, capture_output=True, text=True, errors="ignore")
    return r.stdout


def texte(h):
    h = re.sub(r"<(script|style).*?</\1>", " ", h or "", flags=re.S | re.I)
    h = re.sub(r"<(br|/p|/li|/h\d|/div)[^>]*>", ". ", h, flags=re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


# ─── Le texte propose-t-il vraiment un visa ? ───
POSITIF = re.compile(
    r"(visa sponsorship|sponsorship (is |will be )?(available|provided|offered|possible)|"
    r"(we|company|employer|they) (can|will|do|are able to|is able to|offer to) sponsor|"
    r"sponsor (your|a|the|work|employment|skilled worker|h-?1b|tss|482)( work)? ?(visa|permit)|"
    r"visa (support|assistance|and relocation|& relocation)|relocation (and|&) visa|"
    r"skilled worker (visa|sponsorship)|certificate of sponsorship|lmia (support|available|provided)|"
    r"blue card (support|sponsorship)|parrainage (de|du) visa|visa sponsoris)", re.I)
NEGATIF = re.compile(
    r"((no|not|unable to|cannot|can't|can not|won't|will not|do not|don't|does not|doesn't|without|"
    r"not able to|isn't|aren't|unfortunately|neither)\b[^.]{0,70}\b(sponsor|visa)|"
    r"(sponsor\w*|visa)[^.]{0,50}\b(not (available|provided|offered|possible|supported)|unavailable|n/a)|"
    r"must (already )?(have|hold|possess|be eligible)[^.]{0,50}(right to work|work authori[sz]ation|work permit|eligib)|"
    r"(existing|current|valid|full) (right to work|work authori[sz]ation|work permit)|"
    r"(citizens?|nationals?|green card holders?|permanent residents?) only|security clearance|"
    r"authori[sz]ed to work (in|for)[^.]{0,30}without)", re.I)


STATS = {"lues": 0, "refus_explicite": 0, "sans_mention": 0, "gardees": 0}


def propose_visa(*morceaux):
    t = " ".join(texte(m) for m in morceaux if m)
    STATS["lues"] += 1
    if NEGATIF.search(t):
        STATS["refus_explicite"] += 1
        return False
    if not POSITIF.search(t):
        STATS["sans_mention"] += 1
        return False
    STATS["gardees"] += 1
    return True


# ─── Pays et régions ───
PAYS = {
    "GB": "Royaume-Uni", "UK": "Royaume-Uni", "UNITED KINGDOM": "Royaume-Uni", "ENGLAND": "Royaume-Uni", "SCOTLAND": "Royaume-Uni",
    "WALES": "Royaume-Uni", "LONDON": "Royaume-Uni",
    "US": "États-Unis", "USA": "États-Unis", "UNITED STATES": "États-Unis", "UNITED STATES OF AMERICA": "États-Unis",
    "CA": "Canada", "CANADA": "Canada", "AU": "Australie", "AUSTRALIA": "Australie", "NZ": "Nouvelle-Zélande",
    "NEW ZEALAND": "Nouvelle-Zélande", "DE": "Allemagne", "GERMANY": "Allemagne", "DEUTSCHLAND": "Allemagne",
    "NL": "Pays-Bas", "NETHERLANDS": "Pays-Bas", "IE": "Irlande", "IRELAND": "Irlande", "FR": "France", "FRANCE": "France",
    "BE": "Belgique", "BELGIUM": "Belgique", "LU": "Luxembourg", "LUXEMBOURG": "Luxembourg", "ES": "Espagne", "SPAIN": "Espagne",
    "PT": "Portugal", "PORTUGAL": "Portugal", "IT": "Italie", "ITALY": "Italie", "AT": "Autriche", "AUSTRIA": "Autriche",
    "CH": "Suisse", "SWITZERLAND": "Suisse", "SE": "Suède", "SWEDEN": "Suède", "DK": "Danemark", "DENMARK": "Danemark",
    "NO": "Norvège", "NORWAY": "Norvège", "FI": "Finlande", "FINLAND": "Finlande", "PL": "Pologne", "POLAND": "Pologne",
    "CZ": "Tchéquie", "CZECHIA": "Tchéquie", "CZECH REPUBLIC": "Tchéquie", "EE": "Estonie", "ESTONIA": "Estonie",
    "LT": "Lituanie", "LITHUANIA": "Lituanie", "LV": "Lettonie", "LATVIA": "Lettonie", "MT": "Malte", "MALTA": "Malte",
    "CY": "Chypre", "CYPRUS": "Chypre", "GR": "Grèce", "GREECE": "Grèce", "HU": "Hongrie", "HUNGARY": "Hongrie",
    "RO": "Roumanie", "ROMANIA": "Roumanie", "BG": "Bulgarie", "BULGARIA": "Bulgarie", "HR": "Croatie", "CROATIA": "Croatie",
    "AE": "Émirats arabes unis", "UAE": "Émirats arabes unis", "UNITED ARAB EMIRATES": "Émirats arabes unis", "DUBAI": "Émirats arabes unis",
    "QA": "Qatar", "QATAR": "Qatar", "SA": "Arabie saoudite", "SAUDI ARABIA": "Arabie saoudite", "KW": "Koweït", "KUWAIT": "Koweït",
    "BH": "Bahreïn", "BAHRAIN": "Bahreïn", "OM": "Oman", "OMAN": "Oman", "SG": "Singapour", "SINGAPORE": "Singapour",
    "JP": "Japon", "JAPAN": "Japon", "ZA": "Afrique du Sud", "SOUTH AFRICA": "Afrique du Sud",
}
EUROPE = {"Allemagne", "Pays-Bas", "Irlande", "France", "Belgique", "Luxembourg", "Espagne", "Portugal", "Italie", "Autriche",
          "Suisse", "Suède", "Danemark", "Norvège", "Finlande", "Pologne", "Tchéquie", "Estonie", "Lituanie", "Lettonie", "Malte",
          "Chypre", "Grèce", "Hongrie", "Roumanie", "Bulgarie", "Croatie"}
GOLFE = {"Émirats arabes unis", "Qatar", "Arabie saoudite", "Koweït", "Bahreïn", "Oman"}
GEO_JOBICY = {"usa": "États-Unis", "uk": "Royaume-Uni", "canada": "Canada", "germany": "Allemagne", "australia": "Australie",
              "europe": "Europe", "emea": "Europe", "anywhere": None, "worldwide": None}


def pays_de(x):
    if not x:
        return None
    x = str(x).strip()
    cle = x.upper()
    if cle in PAYS:
        return PAYS[cle]
    for morceau in re.split(r"[,/;|()]+", x):
        m = morceau.strip().upper()
        if m in PAYS:
            return PAYS[m]
    for nom, fr in PAYS.items():
        if len(nom) > 3 and re.search(r"\b" + re.escape(nom) + r"\b", cle):
            return fr
    return None


def region_de(pays):
    if pays == "Royaume-Uni":
        return "uk"
    if pays == "États-Unis":
        return "usa"
    if pays == "Canada":
        return "canada"
    if pays in ("Australie", "Nouvelle-Zélande"):
        return "oceanie"
    if pays in GOLFE:
        return "golfe"
    if pays in EUROPE or pays == "Europe":
        return "europe"
    if pays is None:
        return "monde"
    return "autres"


# ─── Salaire et FCFA ───
TAUX_SECOURS = {"EUR": 1.0, "USD": 1.08, "GBP": 0.85, "CAD": 1.5, "AUD": 1.65, "NZD": 1.8, "CHF": 0.95, "SEK": 11.5,
                "NOK": 11.7, "DKK": 7.46, "PLN": 4.3, "CZK": 25.0, "HUF": 400.0, "RON": 5.0, "SGD": 1.45, "JPY": 165.0,
                "ZAR": 20.0}
ANCRES_USD = {"AED": 3.6725, "SAR": 3.75, "QAR": 3.64, "BHD": 0.376, "OMR": 0.3845, "KWD": 0.307}


def taux_du_jour(precedent):
    j = get_json("https://api.frankfurter.app/latest?from=EUR")
    if j and isinstance(j.get("rates"), dict) and j["rates"].get("USD"):
        r = {"EUR": 1.0, **{k: float(v) for k, v in j["rates"].items()}}
        date = j.get("date", AUJS)
    elif precedent.get("taux"):
        log("  taux du jour indisponibles : taux de la veille gardés")
        return precedent["taux"], precedent.get("taux_date", AUJS)
    else:
        log("  taux du jour indisponibles : taux de secours approximatifs")
        r, date = dict(TAUX_SECOURS), "secours"
    for dev, par_usd in ANCRES_USD.items():
        r[dev] = par_usd * r["USD"]
    return r, date


def par_mois(montant, periode):
    p = (periode or "annual").lower()
    if p.startswith("hour"):
        return montant * 173
    if p.startswith("day"):
        return montant * 21.7
    if p.startswith("week"):
        return montant * 52 / 12
    if p.startswith("fortnight"):
        return montant * 26 / 12
    if p.startswith("month"):
        return montant
    return montant / 12


def salaire(mn, mx, devise, periode, taux):
    try:
        mn = float(mn) if mn not in (None, "", 0, "0") else None
        mx = float(mx) if mx not in (None, "", 0, "0") else None
    except (TypeError, ValueError):
        return None
    if not mn and not mx:
        return None
    devise = (devise or "").upper().strip()
    if devise not in taux:
        return None
    mn, mx = mn or mx, mx or mn
    if mx < mn:
        mn, mx = mx, mn
    if mx > 3 * mn:
        return None  # fourchette trop large pour être une vraie information (ex. 10 000 – 100 000)
    xof = EUR_XOF / taux[devise]
    arr = lambda v: int(round(par_mois(v, periode) * xof / 10000.0) * 10000)
    f_mn, f_mx = arr(mn), arr(mx)
    # Montant manifestement faux (ex. salaire annuel indiqué comme horaire) : on n'affiche rien
    if f_mx < 50000 or f_mx > 150000000:
        return None
    return {"min": mn, "max": mx, "devise": devise, "periode": (periode or "annual").lower(),
            "fcfa_mois_min": f_mn, "fcfa_mois_max": f_mx}


def jour(x):
    if x in (None, ""):
        return None
    try:
        if isinstance(x, (int, float)) or str(x).isdigit():
            return dt.datetime.fromtimestamp(int(x), dt.timezone.utc).date().isoformat()
        return dt.date.fromisoformat(str(x)[:10]).isoformat()
    except (ValueError, OverflowError, OSError):
        return None


def recent(publie):
    return bool(publie) and (AUJ - dt.date.fromisoformat(publie)).days <= MAX_AGE_JOURS


def ident(source, cle):
    return source + "-" + re.sub(r"[^a-z0-9]+", "-", str(cle).lower()).strip("-")[-60:]


def court(t, n=140):
    t = re.sub(r"\s+", " ", t or "").strip()
    return t if len(t) <= n else t[: n - 1].rsplit(" ", 1)[0] + "…"


# ─── Sources ───
def himalayas(taux):
    out, vus = [], set()
    for q in ("visa sponsorship", "sponsor visa", "relocation visa"):
        for page in range(1, 6):
            url = "https://himalayas.app/jobs/api/search?" + urllib.parse.urlencode({"q": q, "sort": "recent", "page": page})
            j = get_json(url)
            jobs = (j or {}).get("jobs") or []
            if not jobs:
                break
            for o in jobs:
                g = o.get("guid") or o.get("applicationLink")
                if not g or g in vus:
                    continue
                vus.add(g)
                expire = jour(o.get("expiryDate"))
                if expire and expire < AUJS:
                    continue
                publie = jour(o.get("pubDate"))
                if not recent(publie) or not propose_visa(o.get("title"), o.get("excerpt"), o.get("description")):
                    continue
                lieux = o.get("locationRestrictions") or []
                pays = pays_de(lieux[0]) if len(lieux) == 1 else None
                page_source = g if str(g).startswith("http") else "https://himalayas.app/jobs"
                out.append({
                    "id": ident("himalayas", g), "source": "himalayas", "titre": court(o.get("title"), 120),
                    "entreprise": court(o.get("companyName"), 70),
                    "lieu": ", ".join(str(x) for x in lieux[:3]) or "Télétravail, monde entier",
                    "pays": pays, "region": region_de(pays) if lieux else "monde", "teletravail": True,
                    "contrat": o.get("employmentType") or "",
                    "salaire": salaire(o.get("minSalary"), o.get("maxSalary"), o.get("currency"), o.get("salaryPeriod"), taux),
                    "postuler": o.get("applicationLink") or page_source, "page_source": page_source,
                    "publie": publie, "expire": expire})
            time.sleep(1.5)
    return out


def jobicy(taux):
    j = get_json("https://jobicy.com/api/jobs?count=200")
    if j is None:
        j = get_json("https://jobicy.com/api/v2/remote-jobs?count=100")
    if j is None:
        return None
    out = []
    for o in j.get("jobs") or []:
        publie = jour(o.get("pubDate"))
        if not recent(publie) or not propose_visa(o.get("jobTitle"), o.get("jobExcerpt"), o.get("jobDescription")):
            continue
        geo = str(o.get("jobGeo") or "")
        pays = GEO_JOBICY.get(geo.lower().strip(), pays_de(geo))
        out.append({
            "id": ident("jobicy", o.get("id") or o.get("url")), "source": "jobicy", "titre": court(html.unescape(o.get("jobTitle") or ""), 120),
            "entreprise": court(html.unescape(o.get("companyName") or ""), 70), "lieu": geo or "Télétravail",
            "pays": None if pays == "Europe" else pays, "region": region_de(pays), "teletravail": True,
            "contrat": ", ".join(o.get("jobType") or []) if isinstance(o.get("jobType"), list) else str(o.get("jobType") or ""),
            "salaire": salaire(o.get("salaryMin") or o.get("annualSalaryMin"), o.get("salaryMax") or o.get("annualSalaryMax"),
                               o.get("salaryCurrency"), o.get("salaryPeriod") or "annual", taux),
            "postuler": o.get("url"), "page_source": o.get("url"), "publie": publie, "expire": None})
    return out


ADZUNA_PAYS = {"gb": "Royaume-Uni", "us": "États-Unis", "ca": "Canada", "au": "Australie", "nz": "Nouvelle-Zélande",
               "de": "Allemagne", "nl": "Pays-Bas", "ie": None, "at": "Autriche", "be": "Belgique", "fr": "France",
               "ch": "Suisse", "pl": "Pologne", "sg": "Singapour"}
ADZUNA_DEVISE = {"gb": "GBP", "us": "USD", "ca": "CAD", "au": "AUD", "nz": "NZD", "de": "EUR", "nl": "EUR", "at": "EUR",
                 "be": "EUR", "fr": "EUR", "ch": "CHF", "pl": "PLN", "sg": "SGD"}


def adzuna(taux):
    app_id, app_key = os.environ.get("ADZUNA_APP_ID", ""), os.environ.get("ADZUNA_APP_KEY", "")
    if not app_id or not app_key:
        log("  Adzuna : pas de clé (ADZUNA_APP_ID / ADZUNA_APP_KEY), source ignorée")
        return []
    out, echecs = [], 0
    for cc, pays in ADZUNA_PAYS.items():
        if cc == "ie":
            continue  # Adzuna ne couvre pas l'Irlande
        url = (f"https://api.adzuna.com/v1/api/jobs/{cc}/search/1?" + urllib.parse.urlencode({
            "app_id": app_id, "app_key": app_key, "what_phrase": "visa sponsorship", "max_days_old": 21,
            "results_per_page": 50, "sort_by": "date", "content-type": "application/json"}))
        j = get_json(url)
        if j is None:
            echecs += 1
            continue
        for o in j.get("results") or []:
            publie = jour(o.get("created"))
            if not recent(publie) or not propose_visa(o.get("title"), o.get("description")):
                continue
            sal = None if str(o.get("salary_is_predicted")) == "1" else salaire(
                o.get("salary_min"), o.get("salary_max"), ADZUNA_DEVISE.get(cc), "annual", taux)
            out.append({
                "id": ident("adzuna", f"{cc}-{o.get('id')}"), "source": "adzuna", "source_pays": cc,
                "titre": court(texte(o.get("title")), 120), "entreprise": court(((o.get("company") or {}).get("display_name") or ""), 70),
                "lieu": ((o.get("location") or {}).get("display_name") or pays or ""), "pays": pays, "region": region_de(pays),
                "teletravail": False, "contrat": " ".join(x for x in (o.get("contract_time"), o.get("contract_type")) if x),
                "salaire": sal, "postuler": o.get("redirect_url"), "page_source": o.get("redirect_url"),
                "publie": publie, "expire": None})
        time.sleep(1.5)
    return None if echecs == len(ADZUNA_PAYS) - 1 else out


def reed(taux):
    cle = os.environ.get("REED_API_KEY", "")
    if not cle:
        log("  Reed : pas de clé (REED_API_KEY), source ignorée")
        return []
    out, vus, details = [], set(), 0
    for q in ("visa sponsorship", "sponsorship available", "skilled worker visa"):
        for skip in (0, 100, 200):
            url = "https://www.reed.co.uk/api/1.0/search?" + urllib.parse.urlencode({"keywords": q, "resultsToTake": 100, "resultsToSkip": skip})
            j = get_json(url, auth=cle)
            if j is None:
                return None if not out else out
            res = j.get("results") or []
            for o in res:
                jid = o.get("jobId")
                if not jid or jid in vus:
                    continue
                vus.add(jid)
                publie = None
                m = re.match(r"(\d{2})/(\d{2})/(\d{4})", str(o.get("date") or ""))
                if m:
                    publie = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
                expire = None
                m = re.match(r"(\d{2})/(\d{2})/(\d{4})", str(o.get("expirationDate") or ""))
                if m:
                    expire = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
                if expire and expire < AUJS:
                    continue
                if not recent(publie):
                    continue
                desc = o.get("jobDescription") or ""
                # L'extrait de recherche est court : on lit l'annonce complète pour vérifier le parrainage (60 au plus)
                if details < 150:
                    d = get_json(f"https://www.reed.co.uk/api/1.0/jobs/{jid}", auth=cle) or {}
                    details += 1
                    desc = d.get("jobDescription") or desc
                    time.sleep(0.5)
                if not propose_visa(o.get("jobTitle"), desc):
                    continue
                page = o.get("jobUrl") or f"https://www.reed.co.uk/jobs/{jid}"
                out.append({
                    "id": ident("reed", jid), "source": "reed", "titre": court(texte(o.get("jobTitle")), 120),
                    "entreprise": court(o.get("employerName") or "", 70), "lieu": o.get("locationName") or "Royaume-Uni",
                    "pays": "Royaume-Uni", "region": "uk", "teletravail": False, "contrat": "",
                    "salaire": salaire(o.get("minimumSalary"), o.get("maximumSalary"), o.get("currency") or "GBP", "annual", taux),
                    "postuler": page, "page_source": page, "publie": publie, "expire": expire})
            if len(res) < 100:
                break
            time.sleep(1)
    return out


# ─── Royaume-Uni : écarter les postes qui ne peuvent pas ouvrir droit au visa Skilled Worker ───
# Depuis juillet 2025, les postes doivent être de niveau licence (RQF 6) et le seuil le plus bas pour un nouveau
# candidat est d'environ 33 400 £ par an. Le visa de « care worker » est fermé aux nouveaux candidats venant de
# l'étranger depuis le 22 juillet 2025 : ces annonces visent des personnes déjà au Royaume-Uni.
UK_SEUIL_MIN = 33400
UK_NON_ELIGIBLE = re.compile(
    r"\b(care (assistant|worker|giver)|carer|support worker|healthcare assistant|domiciliary|invigilator|cleaner|"
    r"kitchen porter|warehouse|picker|packer|labourer|casual|teaching assistant|learning support|cover supervisor|"
    r"receptionist|waiter|waitress|barista|delivery driver|van driver|security officer|apprentice)s?\b", re.I)


def uk_eligible(o):
    if o.get("region") != "uk":
        return True
    if UK_NON_ELIGIBLE.search(o.get("titre") or ""):
        return False
    sal = o.get("salaire")
    if sal and sal.get("devise") == "GBP" and sal.get("periode", "annual").startswith(("ann", "year")) and sal["max"] < UK_SEUIL_MIN:
        return False
    return True


# ─── Registre des employeurs agréés du Home Office (Royaume-Uni) ───
SUFFIXES = re.compile(r"\b(ltd|limited|plc|llp|llc|inc|uk|u k|group|the|co|company|services|t a|t/a)\b")


def nom_cle(x):
    x = html.unescape(str(x or "")).lower().replace("&", " and ")
    x = re.sub(r"\(.*?\)", " ", x)
    x = re.sub(r"[^a-z0-9 ]+", " ", x)
    x = SUFFIXES.sub(" ", x)
    return re.sub(r"\s+", " ", x).strip()


def registre_sponsors():
    import csv
    import io
    j = get_json("https://www.gov.uk/api/content/government/publications/register-of-licensed-sponsors-workers")
    atts = ((j or {}).get("details") or {}).get("attachments") or []
    url = next((a.get("url") for a in atts if str(a.get("url", "")).lower().endswith(".csv")), None)
    if not url:
        log("  registre du Home Office introuvable")
        return None, None
    brut = get_texte(url)
    if len(brut) < 100000:
        log("  registre du Home Office : téléchargement incomplet")
        return None, None
    m = re.search(r"(\d{4}-\d{2}-\d{2})", url)
    noms = set()
    for row in csv.DictReader(io.StringIO(brut)):
        route = " ".join(str(v) for k, v in row.items() if k and "route" in k.lower())
        if "skilled worker" not in route.lower():
            continue
        nom = row.get("Organisation Name") or next(iter(row.values()), "")
        k = nom_cle(nom)
        if len(k) >= 3:
            noms.add(k)
    log(f"  registre du Home Office : {len(noms)} employeurs « Skilled Worker »")
    return noms, (m.group(1) if m else AUJS)


def arbeitnow(taux):
    if os.environ.get("ARBEITNOW_OK") != "1":
        log("  Arbeitnow : désactivé (usage commercial soumis à un forfait, voir l'en-tête du script)")
        return []
    out = []
    for page in (1, 2):
        j = get_json(f"https://www.arbeitnow.com/api/job-board-api?visa_sponsorship=true&page={page}")
        if j is None:
            return None if page == 1 else out
        for o in j.get("data") or []:
            publie = jour(o.get("created_at"))
            if not recent(publie):
                continue
            # Le filtre visa_sponsorship=true de l'API suffit, mais on écarte les annonces qui le contredisent
            if NEGATIF.search(texte(o.get("description"))):
                continue
            pays = pays_de(o.get("location")) or "Allemagne"
            out.append({
                "id": ident("arbeitnow", o.get("slug")), "source": "arbeitnow", "titre": court(o.get("title"), 120),
                "entreprise": court(o.get("company_name"), 70), "lieu": o.get("location") or pays, "pays": pays,
                "region": region_de(pays), "teletravail": bool(o.get("remote")), "contrat": ", ".join(o.get("job_types") or []),
                "salaire": None, "postuler": o.get("url"), "page_source": o.get("url"), "publie": publie, "expire": None})
        time.sleep(1.5)
    return out


def main():
    global FIXTURES
    if "--fixtures" in sys.argv:
        FIXTURES = sys.argv[sys.argv.index("--fixtures") + 1]
    precedent = {}
    if os.path.exists(SORTIE):
        with open(SORTIE, encoding="utf-8") as fh:
            precedent = json.load(fh)
    taux, taux_date = taux_du_jour(precedent)
    offres, etat = [], {}
    for nom, f in (("reed", reed), ("himalayas", himalayas), ("jobicy", jobicy), ("adzuna", adzuna), ("arbeitnow", arbeitnow)):
        log(f"Source {nom}…")
        for k in STATS:
            STATS[k] = 0
        try:
            res = f(taux)
        except Exception as e:  # une source en panne ne doit pas bloquer la mise à jour du site
            log(f"  erreur {nom} : {e!r}")
            res = None
        if res is None:
            # Source muette : on garde ses offres de la veille, pas plus de GARDE_JOURS jours
            anciennes = [o for o in precedent.get("offres", []) if o.get("source") == nom
                         and o.get("vu_le") and (AUJ - dt.date.fromisoformat(o["vu_le"])).days <= GARDE_JOURS
                         and (not o.get("expire") or o["expire"] >= AUJS)]
            log(f"  {nom} indisponible : {len(anciennes)} offres de la veille gardées")
            offres += anciennes
            etat[nom] = "indisponible"
        else:
            for o in res:
                o["vu_le"] = AUJS
            offres += res
            etat[nom] = len(res)
            log(f"  {nom} : {len(res)} offres avec visa (annonces lues : {STATS})")
    # Doublons (même poste, même entreprise sur deux sources)
    uniques, cles = [], set()
    for o in sorted(offres, key=lambda x: x.get("publie") or "", reverse=True):
        k = (re.sub(r"\W+", "", (o.get("titre") or "").lower()), re.sub(r"\W+", "", (o.get("entreprise") or "").lower()))
        if k in cles or not o.get("postuler") or not o.get("titre"):
            continue
        if not uk_eligible(o):
            log(f"  écartée (Royaume-Uni, poste hors visa Skilled Worker) : {o.get('titre')}")
            continue
        cles.add(k)
        uniques.append(o)
    # Employeurs du Royaume-Uni : agréés ou non par le Home Office ?
    log("Registre des employeurs agréés du Home Office…")
    try:
        registre, registre_date = registre_sponsors()
    except Exception as e:
        log(f"  erreur registre : {e!r}")
        registre, registre_date = None, None
    if registre:
        for o in uniques:
            if o.get("region") == "uk":
                o["sponsor_agree"] = nom_cle(o.get("entreprise")) in registre
    else:
        registre_date = precedent.get("registre_date")
    res = {"maj": AUJS, "taux_date": taux_date, "registre_date": registre_date, "taux": {k: round(v, 6) for k, v in taux.items()},
           "sources": etat, "offres": uniques[:300]}
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(SORTIE, "w", encoding="utf-8") as fh:
        json.dump(res, fh, ensure_ascii=False, indent=1)
    log(f"data/visa.json : {len(res['offres'])} offres avec visa ({etat})")


if __name__ == "__main__":
    main()
