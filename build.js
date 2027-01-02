/* ============ BBL ENERGY — CONSTRUCTION DU FRONTEND ============
   Assemble l'interface en un seul fichier HTML autonome et copie les fichiers publics dans frontend/dist/ :
     BBL_Energy.html (interface + moteur partagé shared/engine.js), sw.js, manifest.webmanifest, icônes.
   Usage : npm run build (racine) ou node frontend/build.js. Réglages publics : frontend/.env (voir frontend/config.js).
   Le fichier BBL_Energy.html s'ouvre aussi seul dans Chrome ou Edge (démonstration sans serveur, données sur l'appareil). */
'use strict';
const fs = require('fs'), path = require('path');
const { loadConfig } = require('./config.js');
let CFG; try { CFG = loadConfig(); } catch (e) { console.error(e.message); process.exit(1); }
// FRONTEND_DIST_DIR : autre dossier de sortie (tests d'intégration : construction sans toucher à frontend/dist)
const SRC = path.join(__dirname, 'src'), PUB = path.join(__dirname, 'public'), DIST = process.env.FRONTEND_DIST_DIR ? path.resolve(process.env.FRONTEND_DIST_DIR) : path.join(__dirname, 'dist');
const A = f => fs.readFileSync(path.join(SRC, f), 'utf8');
// moteur métier : shared/engine.js du dépôt frontend (copie identique à celle du backend), sinon celui du dépôt complet (../shared)
const ENGINE_FILE = [path.join(__dirname, 'shared', 'engine.js'), path.join(__dirname, '..', 'shared', 'engine.js')].find(f => fs.existsSync(f));
if (!ENGINE_FILE) { console.error('Moteur introuvable : copiez shared/engine.js depuis le dépôt du backend.'); process.exit(1); }
const engine = fs.readFileSync(ENGINE_FILE, 'utf8'), ui0 = A('ui.js'), ui7 = A('ui_v7.js');
// empreinte comparée à celle annoncée par l'API (/api/health) : un moteur différent du serveur est signalé à l'ouverture
CFG.config.engine = require('crypto').createHash('sha256').update(engine.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
// API hébergée à part : la page (site statique) n'a le droit de contacter que cette adresse
const apiOrigin = /^https?:\/\//.test(CFG.config.apiUrl) ? new URL(CFG.config.apiUrl).origin : '';
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://tile.openstreetmap.org" + (apiOrigin ? ' ' + apiOrigin : '') + "; connect-src 'self'" + (apiOrigin ? ' ' + apiOrigin : '') + "; base-uri 'none'; form-action 'self'";
const BOOT = '/* ============ Démarrage ============ */';
if (ui0.indexOf(BOOT) < 0) { console.error('Repère de démarrage introuvable dans ui.js'); process.exit(1); }
const ui = ui0.replace(BOOT, () => ui7 + '\n' + A('carte.js') + '\n' + A('gps.js') + '\n' + A('saisie.js') + '\n' + A('recouvrement.js') + '\n' + A('ventes.js') + '\n' + A('objectifs.js') + '\n' + A('reseau.js') + '\n' + A('equipe.js') + '\n' + A('notifs.js') + '\n' + A('coach.js') + '\n' + A('promesses.js') + '\n' + A('prix.js') + '\n' + A('xlsx.js') + '\n' + A('pilotage.js') + '\n' + A('territoire.js') + '\n' + A('couverture.js') + '\n' + A('suivi.js') + '\n' + A('insights.js') + '\n' + A('demandes.js') + '\n' + A('layout.js') + '\n' + A('camera.js') + '\n' + A('retour.js') + '\n' + A('maj.js') + '\n' + BOOT); // module V7.0, cartes OpenStreetMap, mise en page (menu, pagination), appareil photo intégré, bouton Retour, mise à jour automatique d'Android, avant le démarrage
const V = f => fs.readFileSync(path.join(__dirname, 'vendor', f), 'utf8'); // bibliothèques tierces intégrées (Leaflet, licence BSD-2 : vendor/leaflet/LICENSE)
const leafletJs = V('leaflet/leaflet.js').replace(/\/\/# sourceMappingURL=.*$/m, ''), leafletCss = V('leaflet/leaflet.css');
// numéro de construction (empreinte du contenu) : publié dans version.json pour que les pages ouvertes détectent une nouvelle version
CFG.config.build = require('crypto').createHash('sha256').update([engine, ui, A('styles.css'), A('index.template.html')].join('\n').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
const version = (engine.match(/ENGINE_VERSION = (\d+)/) || [])[1] || '?';
for (const [n, src] of [['engine.js', engine], ['ui.js', ui], ['leaflet.js', leafletJs]]) { try { new Function(src); } catch (e) { console.error('Erreur de syntaxe dans ' + n + ' : ' + e.message); process.exit(1); } }
if (/<\/script/i.test(engine + ui + leafletJs) || /<\/style/i.test(leafletCss)) { console.error('Séquence </script interdite dans le code'); process.exit(1); }
const html = A('index.template.html')
  .replace('<meta charset="utf-8">', () => '<meta charset="utf-8">' + (apiOrigin ? '\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' : ''))
  .replace('{{TITLE}}', () => CFG.config.appTitle)
  .replace('{{CONFIG}}', () => JSON.stringify(CFG.config))
  .replace('{{ICONS}}', () => A('head_icons.html'))
  .replace('{{CSS}}', () => leafletCss + '\n' + A('styles.css'))
  .replace('{{LEAFLET}}', () => leafletJs)
  .replace('{{LOGO}}', () => A('logo.b64.txt').trim())
  .replace('{{ENGINE}}', () => engine).replace('{{UI}}', () => ui)
  .replace('{{VERSION}}', version + '.0').replace('{{DATE}}', new Date().toISOString().slice(0, 16).replace('T', ' '));
fs.mkdirSync(DIST, { recursive: true });
// fichiers publics d'abord (icônes, service worker, manifeste), la page en dernier : le serveur recharge l'interface quand la page change
for (const f of ['sw.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(PUB, f), path.join(DIST, f));
for (const f of fs.readdirSync(path.join(PUB, 'pwa'))) fs.copyFileSync(path.join(PUB, 'pwa', f), path.join(DIST, f));
fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify({ build: CFG.config.build }) + '\n');
fs.writeFileSync(path.join(DIST, 'BBL_Energy.html'), html);
fs.writeFileSync(path.join(DIST, 'index.html'), html); // site statique (Render Static Site) : page d'accueil
console.log(path.relative(path.join(__dirname, '..'), path.join(DIST, 'BBL_Energy.html')).replace(/\\/g, '/') + ' généré (' + Math.round(html.length / 1024) + ' Ko, moteur v' + version + ', configuration ' + (CFG.file ? path.relative(path.join(__dirname, '..'), CFG.file) : 'par défaut') + ')');
