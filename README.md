# BBL Energy — interface (frontend)

Page unique (PWA) de l'application commerciale BBL Energy, construite dans `dist/` et publiée en **site statique**.
Elle appelle l'API du dépôt **bbl-energy-backend** (adresse dans `BBL_API_URL`).
Ouverte seule (fichier `dist/BBL_Energy.html`), elle fonctionne aussi en démonstration hors connexion.

## Développer en local
1. Node.js 22.13 ou plus récent (aucune dépendance à installer).
2. `.env` : `BBL_API_URL=http://localhost:8080/api/` (API locale, avec `FRONTEND_ORIGIN=http://localhost:5173` côté backend).
3. `npm run build` puis `npm run dev` → http://localhost:5173 (utiliser « localhost » pour les deux, pas 127.0.0.1).

## Tests
`npm test` : configuration, menus, carte, construction.

## Déployer sur Render (sans nom de domaine)
1. Déployer d'abord le backend (dépôt bbl-backend) et noter son adresse, ex. `https://bbl-api.onrender.com`.
2. Render › New › **Static Site** › ce dépôt : Build `npm run build` · Publish directory `dist` · variable `BBL_API_URL` = `api/`.
3. Site › **Redirects/Rewrites** › règle *Rewrite* : Source `/api/*` → Destination `https://bbl-api.onrender.com/api/*`.
   Le navigateur ne voit qu'une adresse : cookie de connexion accepté partout, pas de CORS.
4. Site › **Headers** : en-têtes de sécurité de `render.yaml` (Content-Security-Policy, X-Frame-Options…).
5. Après toute modification de `BBL_…`, redéployer (les valeurs sont lues pendant la construction).

## Plus tard, avec un domaine (app.mondomaine.ci / api.mondomaine.ci)
Supprimer la règle *Rewrite*, `BBL_API_URL=https://api.mondomaine.ci/api/` ; côté backend `FRONTEND_ORIGIN=https://app.mondomaine.ci`.

## Moteur partagé
`shared/engine.js` est une **copie** du fichier du dépôt backend (la référence). Toujours les garder identiques :
à l'ouverture, l'application compare son empreinte à celle de l'API et affiche un avertissement en cas de différence.
