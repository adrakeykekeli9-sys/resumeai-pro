# Opportunité d'Emplois

Site statique : `data/offres.json` (les offres) + `articles/*.html` (les guides) → `node build.mjs` → `dist/`.

Mise à jour quotidienne : modifier `data/offres.json` (ajouter les nouvelles offres, retirer celles clôturées depuis plus de 30 jours, mettre `maj` à la date du jour), puis pousser sur `main`. Render reconstruit le site automatiquement.

Variables d'environnement (Render) : `SITE_URL`, `ADSENSE_CLIENT` (ca-pub-…), `CONTACT_EMAIL`, `CONTACT_WHATSAPP`, `RESUMEAI_URL`.

Champs d'une offre : `id` (unique, minuscules et tirets), `type` (bourse | emploi | stage), `titre`, `organisme`, `pays`, `niveau`, `financement`, `dateLimite` (AAAA-MM-JJ), `publie` (AAAA-MM-JJ), `description`, `lien` (source officielle de préférence).

Types : `bourse`, `emploi`, `stage`, `formation`. Champ facultatif `secteur: "ong"` pour les offres d'ONG (rubrique /ong/). `dateLimite: null` = offre ouverte en continu. Champ facultatif `concours: true` pour faire apparaître une offre dans la rubrique /concours/ (les concours, prix, hackathons, fellowships et appels à candidatures y sont déjà classés automatiquement d'après le titre et la description).

Règle de vérification : une offre n'est publiée que si l'annonce précise est retrouvée sur le site officiel de l'organisme (ou sur un portail officiel de recrutement : careers.un.org, ReliefWeb avec lien vers l'annonce, portail carrières de l'ONG). Le champ `lien` doit pointer vers l'annonce elle-même, jamais vers une page d'accueil. Les programmes permanents (portail de recrutement, formation ouverte en continu) peuvent pointer vers leur page officielle.

### Page « International » (/international/)

Elle liste les offres hors Togo ouvertes aux candidats de toutes nationalités. Le classement est automatique : bourses, et postes qui ne sont ni nationaux (NO, G, « ressortissants », « recrutement local »…) ni des postes d'appui (assistant, stagiaire, agent…). Pour forcer le classement d'une offre, ajoutez `"international": true` ou `"international": false`.

### Travailler à l'étranger (/etranger/)

`data/programmes.json` liste les programmes officiels de recrutement international par destination (Canada, Québec, Allemagne, Luxembourg, France…). Chaque programme doit pointer vers un site gouvernemental. Vérifiez les conditions au moins une fois par mois.

### Offres d'emploi à l'étranger ouvertes aux candidats d'Afrique

- **Canada** : `python3 -I scripts/canada_jobbank.py /chemin/sortie.json 10` lit le Guichet-Emplois (site officiel) et ne garde que les offres dont la rubrique « Qui peut postuler » accepte les « autres candidats, avec ou sans un permis de travail canadien valide ». Le serveur coupe parfois les connexions : relancer si besoin. Publier avec `"pays": "Canada (Ville, PROV)"`, `"international": true`, lien vers `https://www.guichetemplois.gc.ca/rechercheemplois/offredemploi/<id>`.
- **Europe et Royaume-Uni** : ne publier une offre individuelle que si l'annonce officielle (EURES, Make it in Germany, employeur) indique clairement qu'elle est ouverte aux candidats hors UE, ou qu'un parrainage de visa est proposé.

### Version anglaise (/en/)

Le site est généré en français (racine) et en anglais (`/en/…`), avec un sélecteur FR | EN et les balises `hreflang`.
- Textes de l'interface : directement dans `build.mjs` via `t("français", "English")`.
- Offres : traductions dans `data/offres_en.json`, indexées par `id` : `{ "titre", "description", "niveau", "financement", "pays" (facultatif) }`. **Chaque nouvelle offre doit y être ajoutée** ; sinon la page anglaise affiche le texte français avec une mention.
- Programmes à l'étranger : sous-objets `"en"` dans `data/programmes.json`.
- Les guides et le message WhatsApp restent en français.

## Mise à jour automatique (sans Claude Code)

Le fichier `.github/workflows/opportunite-emplois-quotidien.yml` lance chaque matin `scripts/auto_update.py`
sur les serveurs de GitHub, puis demande à Render de remettre le site en ligne (secret GitHub
`RENDER_DEPLOY_HOOK` = adresse « Deploy Hook » du service Render). Cela fonctionne même quand l'abonnement
Claude est épuisé.

- Horaire : 4 essais (04:17, 05:41, 06:23 et 07:52 UTC, heure de Lomé), car GitHub lance souvent ces tâches
  avec des heures de retard. Le premier essai qui démarre fait la mise à jour ; les suivants voient le commit
  « Mise à jour automatique du JJ/MM/AAAA » et s'arrêtent.
- Sans réglage : retrait des offres expirées depuis plus de 30 jours, offres du Guichet-Emplois du Canada.
- Avec le secret GitHub `ANTHROPIC_API_KEY` (clé de l'API Claude, facturée à l'usage, séparée de l'abonnement) :
  lecture en priorité de toutes les nouvelles annonces du Togo (JobRelais et EmploiTogo, 3 à 4 pages de liste), puis de HumanitaireHub, règle de vérification, fiche en
  français et en anglais (20 offres au plus par jour, variable `MAX_NOUVELLES`).
- MODE SANS IA : si la clé manque ou si l'API refuse (crédit épuisé, clé bloquée), le script continue sans IA.
  Il publie seulement les annonces locales du Togo complètes (employeur nommé et sans portail de recrutement,
  poste, lieu au Togo, e-mail de candidature, date limite dans au moins 2 jours), avec une description modèle
  et le champ `"a_verifier": true`. Les autres annonces ne sont pas marquées comme vues : l'IA les examinera
  quand le crédit reviendra. Un avertissement « API Claude indisponible » apparaît dans le résumé du passage
  sur GitHub (onglet Actions).
- ROUTINE CLAUDE : chaque jour, revérifier les offres `"a_verifier": true` (poste, employeur, date, lieu),
  réécrire leur description en 2 à 4 phrases originales et leur version anglaise, puis retirer le champ.
- Modèle : `claude-haiku-5-5` par défaut (le moins cher) ; la variable GitHub `CLAUDE_MODEL` peut le changer.
- `data/vus.json` garde les annonces déjà examinées.

## Fiches enrichies (depuis le 19/12/2026, pour AdSense)

Champs facultatifs d'une offre, affichés en rubriques sur sa page :
- `missions` : liste de 3 à 6 missions principales, reformulées à partir de l'annonce officielle ;
- `profil` : liste de 3 à 5 points du profil recherché ;
- `postuler` : comment postuler (pièces, adresse, objet, date limite) ;
- `conseil` : un conseil original et propre au poste.
Même champs traduits dans `data/offres_en.json` (listes en anglais). Ne jamais inventer : tout doit venir de l'annonce officielle.

## Emplois avec visa parrainé (/emplois-avec-visa/, depuis le 27/12/2026)

`scripts/visa_jobs.py` (lancé chaque matin par le workflow quotidien) écrit `data/visa.json` : offres dont l'annonce
propose un parrainage de visa, salaire converti en FCFA par mois (taux BCE du jour, 1 € = 655,957 FCFA).
- **Himalayas** et **Jobicy** : gratuits, sans clé. Conditions : lien visible vers la source, bouton « Postuler » =
  lien fourni par la source, **jamais de données JobPosting** pour ces offres ni de reprise dans un flux (social.xml
  ne liste donc aucune de ces offres), offres expirées retirées.
- **Adzuna** : actif seulement avec les secrets GitHub `ADZUNA_APP_ID` et `ADZUNA_APP_KEY` (compte gratuit sur
  developer.adzuna.com). Logo « Jobs by Adzuna » d'au moins 116 × 23 px avec lien à côté de chaque offre ; pas de
  description complète ; pas de chiffres tirés de leurs offres (nombre d'offres par pays, salaire moyen).
- **Reed** (Royaume-Uni) : actif seulement avec le secret GitHub `REED_API_KEY` (clé gratuite sur reed.co.uk/developers).
  Lien vers l'annonce Reed à côté de chaque offre ; l'annonce complète est lue pour vérifier le parrainage (60 par jour au plus).
- **Registre des employeurs agréés du Home Office** (gov.uk, Open Government Licence v3) : téléchargé chaque jour, il
  ajoute le badge « Employeur agréé par le Home Office » aux offres du Royaume-Uni dont l'employeur y figure (route Skilled Worker).
- **Adzuna** : retiré du plan le 27/12/2026 (pour un site avec publicité : 14 jours d'essai puis contrat payant). Le code reste,
  inactif sans les secrets.
- **Arbeitnow** : désactivé (`ARBEITNOW_OK=1` pour l'activer) car son auteur demande un forfait pour l'usage commercial.
- Filtre : une phrase qui propose le visa ET aucune phrase qui le refuse (« no sponsorship », « right to work »…).
- Guides liés : `articles/visa-skilled-worker-royaume-uni.html`, `eimt-canada-offre-emploi-visa.html`,
  `carte-bleue-europeenne-travailler-europe.html`, `visa-travail-golfe-emirats-qatar-arabie.html` (chiffres à revoir
  chaque année : seuils de salaire, niveau de langue).
- Post « visa » dans social.xml le lundi à 12 h (UTC), en rotation sur les 4 guides, sans liste d'offres.

## Source à fouiller : cDiscussion.com (demandée par le propriétaire le 29/12/2026)

À parcourir de temps en temps, au moins chaque mardi, jeudi et samedi (jours sans grande fouille ONU/ONG), après le Togo :
https://www.cdiscussion.com/offres-emploi (pages `?type_offre=Offre+d%27emploi&page=1` à `3`), puis `/appels-offres`
et `/formations`. C'est un agrégateur basé à Cotonou (Bénin et Togo) : il signale beaucoup d'offres ONU, ONG, banques
et employeurs d'Afrique de l'Ouest, mais le texte complet est souvent un document caché derrière « Voir comment postuler ».
On ne publie donc jamais avec un lien cDiscussion : chaque piste est confirmée sur le portail officiel de l'employeur
(règle de vérification, point a), ou, pour un employeur local sans portail, sur l'annonce d'origine nommée et datée.
Les annonces examinées vont dans data/vus.json (adresse `https://www.cdiscussion.com/offres-emploi?details-job=<n°>`).
Dans le rapport : ligne « cDiscussion : examinées / publiées / écartées (raison) ».
