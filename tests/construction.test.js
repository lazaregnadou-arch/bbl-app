/* Construction du frontend : même site (api/) ou API hébergée à part (site statique : index.html, CSP limitée à l'API). */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
function build(envText) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bbl-front-')); const envFile = path.join(out, 'test.env'); fs.writeFileSync(envFile, envText);
  const env = Object.assign({}, process.env, { FRONTEND_ENV_FILE: envFile, FRONTEND_DIST_DIR: out }); delete env.BBL_API_URL; execFileSync(process.execPath, [path.join(ROOT, 'build.js')], { env, stdio: 'pipe' });
  return { out, html: fs.readFileSync(path.join(out, 'BBL_Energy.html'), 'utf8') };
}
test('API hébergée à part : index.html, CSP limitée à l’API, empreinte du moteur', () => {
  const { out, html } = build('BBL_API_URL=https://api.bbl.ci/api/\nDATABASE_URL=postgres://ne-doit-pas-sortir\n');
  try {
    assert.ok(fs.existsSync(path.join(out, 'index.html')), 'page d’accueil du site statique');
    const csp = (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1]; assert.ok(csp, 'CSP présente');
    assert.match(csp, /connect-src 'self' https:\/\/api\.bbl\.ci(;|$)/); assert.match(csp, /img-src[^;]*https:\/\/tile\.openstreetmap\.org/);
    assert.doesNotMatch(csp, /script-src[^;]*https?:/, 'aucun script externe');
    assert.match(html, /"apiUrl":"https:\/\/api\.bbl\.ci\/api\/"/); assert.ok(!html.includes('ne-doit-pas-sortir'));
    const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'shared/engine.js'), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
    assert.ok(html.includes('"engine":"' + h + '"'), 'empreinte du moteur intégrée');
    for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png']) assert.ok(fs.existsSync(path.join(out, f)), f);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
test('même adresse (api/, relais Render /api/* → backend) : index.html, CSP posée par l’hébergeur (render.yaml)', () => {
  const { out, html } = build('BBL_PAGE_SIZE=7\n');
  try { assert.match(html, /"apiUrl":"api\/"/); assert.match(html, /"pageSize":7/); assert.ok(!/http-equiv="Content-Security-Policy"/.test(html)); assert.ok(fs.existsSync(path.join(out, 'index.html'))); }
  finally { fs.rmSync(out, { recursive: true, force: true }); }
});
