# misericordededieu.com

Site statique hébergé sur Netlify (projet `animated-heliotrope-7e2c9a`, siteId `a1cdfd89-2895-46ac-9814-e584e7d68bc6`), sans dépôt relié : on déploie le dossier `site/` avec l'outil Netlify MCP `deploy-site`.

- `site/` : les fichiers publiés tels quels.
- `tools/gen.py site` : génère le programme de prière (`/programme`, `/programme/<jour>`), la page Psaume 91 et les articles hebdomadaires, et met à jour l'accueil, la liste des enseignements, les pieds de page et le sitemap. Sans effet de bord si on le relance.
- `articles/<slug>.html` : une prière ou un enseignement par semaine. Première ligne : `<!--{"titre", "description", "resume", "date"}-->` (titre ≤ 60, description ≤ 158), puis le corps en HTML (p, h2, ul, `blockquote class="verse"` avec `<cite>`, `div class="prayer"` avec `h3`). Versets selon Louis Segond 1910.
