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

## Déployer sur Render
1. Render › New › **Static Site** › ce dépôt (ou Blueprint `render.yaml`) :
   Build `npm run build` · Publish directory `dist` · variable `BBL_API_URL` = `https://api.mondomaine.ci/api/`.
2. Settings › Custom Domains › `app.mondomaine.ci`.
3. Côté API : `FRONTEND_ORIGIN=https://app.mondomaine.ci`.
4. Après toute modification de `BBL_…`, redéployer (les valeurs sont lues pendant la construction).

## Moteur partagé
`shared/engine.js` est une **copie** du fichier du dépôt backend (la référence). Toujours les garder identiques :
à l'ouverture, l'application compare son empreinte à celle de l'API et affiche un avertissement en cas de différence.
