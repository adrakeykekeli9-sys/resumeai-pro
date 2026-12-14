# Vigie SEO – outil d'audit SEO personnel

Un outil original, gratuit et à usage personnel, pour suivre la santé SEO de vos sites :

- **Projets** : un site par projet, avec la note de santé et l'évolution depuis l'audit précédent.
- **Audit de site** : explore le site (accueil + sitemap.xml, en respectant robots.txt) et contrôle plus de 30 points :
  - pages en erreur, liens internes cassés, redirections ;
  - titres, descriptions et H1 (absents, trop longs, en double) ;
  - contenu trop court, données structurées JSON-LD, hreflang, langue ;
  - HTTPS (HSTS, contenu mixte), vitesse, images sans alt, Open Graph ;
  - liens internes entrants, profondeur, pages orphelines.
- **Notes par thème**, **pages à améliorer**, **liste des pages explorées** (tri et filtre), **historique** (20 derniers audits) et **export CSV**.
- **Contrôle d'une page** : analyse immédiate d'une seule adresse, avec ses **mots-clés** (présents ou non dans le titre, le H1, la description), toutes ses **balises** (meta, Open Graph, Twitter) et le **plan de ses titres**.
- **Idées de mots-clés** : les suggestions de recherche Google autour d'un sujet, par pays et par langue (sans volumes : ceux-ci sont dans OpenSEO).
- **Concurrents** (onglet de chaque projet) : explore jusqu'à 60 pages d'un site concurrent et montre ses mots-clés, sa structure, ses données structurées, ses titres, et les mots-clés qu'il travaille mais pas vous.
- **Plusieurs sites** : un projet par site, sans limite.
- Audit automatique chaque semaine tant que le serveur tourne.

Les données restent chez vous (dossier `data/`). Non inclus, car il faut des bases payantes : les volumes de mots-clés, les positions Google en temps réel et les backlinks. Pour vos vrais clics et positions, utilisez Google Search Console.

## Lancer sur votre ordinateur

Il faut Node.js 20 ou plus récent (https://nodejs.org).

```bash
cd tools/vigie-seo
npm install
npm start
```

Ouvrez ensuite http://localhost:8787 dans votre navigateur.

## Audit en ligne de commande

```bash
node cli.mjs https://opportunite-emplois.org 200
```

## Mettre en ligne (facultatif)

Si vous l'hébergez (par exemple sur Render), protégez-le par un mot de passe avec la variable d'environnement `VIGIE_PASSWORD`. Les audits sont stockés dans `data/` : prévoyez un disque persistant, sinon l'historique repart à zéro à chaque redémarrage.

## Garder les données sur un hébergement sans disque (Render gratuit)

Sur Render gratuit, le dossier `data/` est effacé à chaque redémarrage. Deux réglages (variables d'environnement) l'évitent :

- `VIGIE_SEED_PROJECTS` : liste JSON des projets à recréer au démarrage, avec des identifiants fixes, par exemple
  `[{"id":"opportunite-emplois","name":"Opportunité d'Emplois","url":"https://opportunite-emplois.org","maxPages":300}]`.
  Un projet sans audit est audité automatiquement au démarrage. Aucun secret nécessaire.
- Sauvegarde complète (historique des audits, concurrents) dans un **dépôt GitHub privé** :
  - `VIGIE_GITHUB_REPO` : `proprietaire/depot` (dépôt privé, vide au départ) ;
  - `VIGIE_GITHUB_TOKEN` : jeton GitHub « fine-grained » limité à ce seul dépôt, permission *Contents : Read and write*.
  Au démarrage, `data/` est restauré depuis ce dépôt ; chaque audit, projet ou suppression y est recopié.
  Ne mettez jamais ce jeton dans le code : seulement dans les variables d'environnement de l'hébergeur.
