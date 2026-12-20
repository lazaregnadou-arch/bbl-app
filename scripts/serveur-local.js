/* Serveur local de développement : sert dist/ sur http://localhost:5173 (ou PORT). Production : site statique (Render). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', 'dist'), PORT = +process.env.PORT || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
if (!fs.existsSync(path.join(DIST, 'BBL_Energy.html'))) { console.error('Lancez d’abord « npm run build ».'); process.exit(1); }
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = fs.existsSync(path.join(DIST, 'index.html')) ? '/index.html' : '/BBL_Energy.html';
  const f = path.join(DIST, path.normalize(p)); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('Introuvable'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, 'localhost', () => console.log('Frontend local : http://localhost:' + PORT));
