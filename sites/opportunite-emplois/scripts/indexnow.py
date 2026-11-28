"""Signale les pages nouvelles ou modifiées à IndexNow (Bing, Yandex, Seznam, Naver…).

Bing alimente la recherche de ChatGPT et de Copilot : une page signalée y apparaît plus vite.
Usage : python3 -I scripts/indexnow.py [AAAA-MM-JJ]   (par défaut : aujourd'hui, UTC)
"""
import datetime
import json
import os
import re
import sys
import urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
SITE = "https://opportunite-emplois.org"
HOST = "opportunite-emplois.org"


def cle():
    src = open(os.path.join(ICI, "..", "build.mjs"), encoding="utf-8").read()
    return re.search(r'const INDEXNOW_KEY = "([0-9a-f]+)"', src).group(1)


def main():
    jour = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    d = json.load(open(os.path.join(ICI, "..", "data", "offres.json"), encoding="utf-8"))
    urls = [f"{SITE}/", f"{SITE}/en/", f"{SITE}/pays/togo/", f"{SITE}/international/", f"{SITE}/emplois/",
            f"{SITE}/stages/", f"{SITE}/bourses/", f"{SITE}/ong/", f"{SITE}/etranger/", f"{SITE}/formations/"]
    for o in d["offres"]:
        if o.get("publie") == jour:
            urls += [f"{SITE}/offres/{o['id']}/", f"{SITE}/en/offres/{o['id']}/"]
    k = cle()
    corps = json.dumps({"host": HOST, "key": k, "keyLocation": f"{SITE}/{k}.txt", "urlList": urls}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=corps,
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print(f"IndexNow : {len(urls)} adresses envoyées (HTTP {r.status})")
    except urllib.error.HTTPError as e:
        # 202 = accepté, 403 = clé introuvable, 422 = adresses hors du site
        print(f"IndexNow : réponse HTTP {e.code} pour {len(urls)} adresses")
    except Exception as e:  # ne jamais faire échouer la mise à jour pour ça
        print("IndexNow : échec", e)


if __name__ == "__main__":
    main()
