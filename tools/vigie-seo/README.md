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
- **Contrôle d'une page** : analyse immédiate d'une seule adresse.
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
