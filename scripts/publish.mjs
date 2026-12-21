// Publie le prochain carrousel ou le prochain Reel sur Instagram (API officielle de Meta).
// Variables d'environnement :
//   IG_ACCESS_TOKEN  (obligatoire) jeton Instagram longue durée
//   KIND             "carrousel" (défaut) ou "reel"
//   COUNT            nombre de publications (défaut 1)
//   DRY_RUN          "true" = vérifie tout (jeton, fichiers) sans rien publier
//   SCHEDULED        "true" quand c'est l'horaire automatique : applique le rythme
//   RYTHME           "auto" (défaut : 1 par jour jusqu'à FIN_QUOTIDIEN, puis 4 par semaine),
//   FIN_QUOTIDIEN    dernier jour de publication quotidienne, AAAA-MM-JJ (défaut 2027-01-31)
//                    "quotidien" ou "4-par-semaine"
//   MEDIA_BASE_URL   adresse publique du dossier output/ (défaut : GitHub Pages du dépôt)
//   IG_API_VERSION   version de l'API (défaut v23.0)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE = path.join(ROOT, 'state/published.json');
const REEL_STATE = path.join(ROOT, 'state/published-reels.json');
const { posts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/posts.json'), 'utf8'));
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []);
const published = read(STATE);
const reels = read(REEL_STATE);

const TOKEN = process.env.IG_ACCESS_TOKEN;
const KIND = process.env.KIND === 'reel' ? 'reel' : 'carrousel';
const COUNT = Math.max(1, parseInt(process.env.COUNT || '1', 10));
const DRY = process.env.DRY_RUN === 'true';
const RYTHME = process.env.RYTHME || 'auto';
const VERSION = process.env.IG_API_VERSION || 'v23.0';
// Jeton « Instagram Login » (commence par IG) → graph.instagram.com ; jeton « Unified login » / utilisateur système (EA…) → graph.facebook.com
const FB = !!TOKEN && !TOKEN.startsWith('IG');
const API = process.env.IG_API_BASE || `https://graph.${FB ? 'facebook' : 'instagram'}.com/${VERSION}`; // IG_API_BASE : uniquement pour les tests
const [owner = '', repo = ''] = (process.env.GITHUB_REPOSITORY || '').split('/');
const BASE = (process.env.MEDIA_BASE_URL || `https://${owner.toLowerCase()}.github.io/${repo}/output`).replace(/\/$/, '');
const NOW = process.env.FAKE_NOW ? new Date(process.env.FAKE_NOW) : new Date(); // FAKE_NOW : uniquement pour les tests

const fail = (msg) => { console.error(`\n❌ ${msg}\n`); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); };

// ---------- Rythme ----------
function rythmeDuJour() {
  const nom = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(NOW);
  const jourParis = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[nom];
  const quatre = [1, 3, 5, 7].includes(jourParis); // lundi, mercredi, vendredi, dimanche
  if (RYTHME === 'quotidien') return { ok: true, info: 'rythme quotidien' };
  if (RYTHME === '4-par-semaine') return { ok: quatre, info: 'rythme 4 par semaine' };
  const fin = process.env.FIN_QUOTIDIEN || '2027-01-31'; // dernier jour de publication quotidienne (inclus)
  const aujourdhui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(NOW); // AAAA-MM-JJ
  if (aujourdhui <= fin) return { ok: true, info: `période quotidienne jusqu'au ${fin} inclus` };
  return { ok: quatre, info: `après le ${fin} : 4 publications par semaine (lundi, mercredi, vendredi, dimanche)` };
}

if (process.env.SCHEDULED === 'true') {
  const r = rythmeDuJour();
  console.log(`Rythme : ${r.info}.`);
  if (!r.ok) { console.log("Pas de publication prévue aujourd'hui."); process.exit(0); }
  // GitHub lance les horaires automatiques avec des heures de retard : le robot essaie plusieurs fois
  // par jour, mais ne publie qu'une fois par jour (heure de Paris) pour chaque type.
  const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(d));
  const deja = (KIND === 'reel' ? reels : published).some((e) => e.date && jourParis(e.date) === jourParis(NOW));
  if (deja) { console.log(`Déjà publié aujourd'hui (${KIND}) : rien à faire.`); process.exit(0); }
}

// ---------- API Instagram ----------
async function api(method, endpoint, params = {}) {
  const url = `${API}/${endpoint}`;
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = method === 'GET' ? await fetch(`${url}?${body}`) : await fetch(url, { method, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    throw new Error(`Instagram a refusé (${endpoint}) : ${e.message || res.status} ${e.error_user_msg || ''}`.trim());
  }
  return data;
}

// Attend qu'Instagram ait fini de traiter un élément (image, vidéo ou carrousel).
async function waitReady(id, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const { status_code, status } = await api('GET', id, { fields: 'status_code,status' });
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Traitement refusé par Instagram (${status || status_code}) pour ${id}`);
    await sleep(5000);
  }
  throw new Error(`Instagram met trop de temps à traiter ${id}`);
}

async function checkUrl(url) {
  const head = await fetch(url, { method: 'HEAD' }).catch(() => ({ ok: false, status: 'réseau' }));
  if (!head.ok) return fail(`Fichier inaccessible (${head.status}) : ${url}\n   Vérifiez que le dépôt est PUBLIC et que GitHub Pages est activé (GUIDE, étape 2).`);
}

// ---------- File d'attente ----------
const doneC = new Set(published.map((p) => p.id));
const doneR = new Set(reels.map((p) => p.id));
const queue = KIND === 'reel'
  ? posts.filter((p) => doneC.has(p.id) && !doneR.has(p.id)) // un Reel = la version vidéo d'un carrousel déjà publié
  : posts.filter((p) => !doneC.has(p.id));
console.log(`${KIND === 'reel' ? 'Reels' : 'Carrousels'} en attente : ${queue.length}.`);
if (!queue.length) {
  if (KIND === 'reel') { console.log('Aucun Reel à publier pour le moment.'); process.exit(0); }
  fail("Plus aucun post en attente ! Demandez à Claude d'en préparer de nouveaux.");
}
if (!TOKEN) fail('Le secret IG_ACCESS_TOKEN est manquant (Settings → Secrets and variables → Actions).');

const connexion = (e) => fail(`Connexion à Instagram impossible. Le jeton est peut-être expiré ou incorrect.\n   ${e.message}`);
let me;
if (!FB) me = await api('GET', 'me', { fields: 'user_id,username' }).catch(connexion);
else {
  let id = process.env.IG_USER_ID || '17841459461160677'; // compte @fokus_hacks
  if (!id) {
    const pages = await api('GET', 'me/accounts', { fields: 'instagram_business_account' }).catch(() => ({ data: [] }));
    id = (pages.data || []).map((p) => p.instagram_business_account?.id).find(Boolean);
  }
  if (!id) fail("Identifiant du compte Instagram introuvable. Ajoutez la variable IG_USER_ID (Settings → Secrets and variables → Actions → Variables).");
  const info = await api('GET', id, { fields: 'username' }).catch(connexion);
  me = { user_id: id, username: info.username };
}
console.log(`Connecté au compte Instagram @${me.username}.`);

for (const post of queue.slice(0, COUNT)) {
  const dir = path.join(ROOT, 'output', post.id);
  const caption = `${post.caption}\n.\n${post.hashtags.map((h) => '#' + h).join(' ')}`;
  let creation;

  if (KIND === 'reel') {
    if (!fs.existsSync(path.join(dir, 'reel.mp4'))) fail(`Vidéo manquante pour ${post.id}. Lancez l'action « Fabriquer les images ».`);
    const video_url = `${BASE}/${post.id}/reel.mp4`;
    await checkUrl(video_url);
    console.log(`\n▶ Reel ${post.id}`);
    if (DRY) { console.log('   (test : rien n\'est publié)'); continue; }
    ({ id: creation } = await api('POST', `${me.user_id}/media`, { media_type: 'REELS', video_url, caption, share_to_feed: 'true' }));
    await waitReady(creation, 120);
  } else {
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d+\.jpg$/.test(f)).sort() : [];
    if (files.length < 2) fail(`Images manquantes pour ${post.id}. Lancez l'action « Fabriquer les images ».`);
    let base = BASE;
    const ok = await fetch(`${BASE}/${post.id}/${files[0]}`, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    if (!ok && !process.env.MEDIA_BASE_URL && process.env.GITHUB_REPOSITORY) {
      base = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/${process.env.GITHUB_REF_NAME || 'main'}/output`;
      console.log('GitHub Pages indisponible pour ce post : images lues directement depuis le dépôt.');
    }
    const urls = files.map((f) => `${base}/${post.id}/${f}`);
    await checkUrl(urls[0]);
    console.log(`\n▶ Carrousel ${post.id} : ${files.length} images`);
    if (DRY) { console.log('   (test : rien n\'est publié)\n' + caption.split('\n').map((l) => '   | ' + l).join('\n')); continue; }
    const children = [];
    for (const image_url of urls) children.push((await api('POST', `${me.user_id}/media`, { image_url, is_carousel_item: 'true' })).id);
    for (const id of children) await waitReady(id);
    ({ id: creation } = await api('POST', `${me.user_id}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption }));
    await waitReady(creation);
  }

  const { id: mediaId } = await api('POST', `${me.user_id}/media_publish`, { creation_id: creation });
  const { permalink } = await api('GET', mediaId, { fields: 'permalink' }).catch(() => ({}));
  const entry = { id: post.id, media_id: mediaId, permalink: permalink || null, date: NOW.toISOString() };
  if (KIND === 'reel') { reels.push(entry); save(REEL_STATE, reels); } else { published.push(entry); save(STATE, published); }
  console.log(`   ✅ Publié : ${permalink || mediaId}`);
  if (COUNT > 1) await sleep(process.env.FAKE_NOW ? 10 : 60000); // une minute entre deux publications
}

if (KIND === 'carrousel') {
  const left = posts.length - published.length;
  console.log(`\nIl reste ${left} post(s) en attente.`);
  if (left <= 7) console.log("⚠️ Moins d'une semaine de posts : demandez à Claude d'en préparer d'autres.");
}
