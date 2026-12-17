// Fabrique les images (JPEG 1080 x 1350) de chaque post à partir de content/posts.json.
// Usage : node scripts/render.mjs            -> rend les posts qui n'ont pas encore d'images
//         node scripts/render.mjs --all      -> rend tout de nouveau
//         node scripts/render.mjs 05-onglet-ferme  -> rend un seul post
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv.find((a) => a.startsWith('--out='))?.split('=')[1] || path.join(ROOT, 'output');
const { posts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/posts.json'), 'utf8'));

const THEMES = {
  methode: 'La méthode',
  raccourci: 'Le raccourci express',
  outil: "L'outil gratuit",
  top5: 'Le top 5',
};

// Palettes de couleurs. Choix : content/style.json -> "palette", ou variable PALETTE, ou --palette=nom.
export const PALETTES = {
  nuit:    { label: 'Nuit & jaune (actuelle)', bg: '#1E1E2F', accent: '#FFD43B', ink: '#1E1E2F', text: '#F5F5F7', body: '#DCDCE6', sub: '#C9C9D6', muted: '#9A9AB0',
             keybg: '#2E2E46', keyline: '#4A4A6A', keyshadow: '#14141F', keytext: '#FFFFFF', glow1: 'rgba(255,212,59,0.10)', glow2: 'rgba(120,120,255,0.10)', dots: 'rgba(255,255,255,0.18)' },
  ocean:   { label: 'Océan & orange', bg: '#0B2545', accent: '#FF9F1C', ink: '#0B2545', text: '#F4F7FB', body: '#D6E2F0', sub: '#B7C8DC', muted: '#8AA2BF',
             keybg: '#13355F', keyline: '#2B5286', keyshadow: '#061528', keytext: '#FFFFFF', glow1: 'rgba(255,159,28,0.12)', glow2: 'rgba(64,160,255,0.14)', dots: 'rgba(255,255,255,0.16)' },
  violet:  { label: 'Violet électrique', bg: '#17112B', accent: '#B68CFF', ink: '#17112B', text: '#F6F3FF', body: '#DDD5F5', sub: '#C2B8E3', muted: '#9387B8',
             keybg: '#2A2048', keyline: '#463A70', keyshadow: '#0B0717', keytext: '#FFFFFF', glow1: 'rgba(182,140,255,0.16)', glow2: 'rgba(255,92,200,0.10)', dots: 'rgba(255,255,255,0.16)' },
  neon:    { label: 'Noir & vert néon', bg: '#0B0B0C', accent: '#39FF88', ink: '#0B0B0C', text: '#F2F2F2', body: '#D4D4D6', sub: '#B5B5B9', muted: '#85858C',
             keybg: '#1C1C1F', keyline: '#3A3A40', keyshadow: '#000000', keytext: '#FFFFFF', glow1: 'rgba(57,255,136,0.10)', glow2: 'rgba(57,255,136,0.05)', dots: 'rgba(255,255,255,0.14)' },
  corail:  { label: 'Crème & corail (clair)', bg: '#FFF6EE', accent: '#FF5A36', ink: '#FFFFFF', text: '#1D1D1F', body: '#3A3A3C', sub: '#5E5E63', muted: '#8E8E93',
             keybg: '#FFFFFF', keyline: '#E8D9CB', keyshadow: '#D8C3B0', keytext: '#1D1D1F', glow1: 'rgba(255,90,54,0.10)', glow2: 'rgba(255,190,120,0.18)', dots: 'rgba(0,0,0,0.10)' },
  blanc:   { label: 'Blanc & bleu (clair)', bg: '#F6F7FB', accent: '#2D5BFF', ink: '#FFFFFF', text: '#111827', body: '#374151', sub: '#4B5563', muted: '#8B93A1',
             keybg: '#FFFFFF', keyline: '#DCE1EA', keyshadow: '#C5CCD8', keytext: '#111827', glow1: 'rgba(45,91,255,0.08)', glow2: 'rgba(120,200,255,0.12)', dots: 'rgba(0,0,0,0.09)' },
};
const STYLE_FILE = path.join(ROOT, 'content/style.json');
const argPalette = process.argv.find((a) => a.startsWith('--palette='))?.split('=')[1];
const PALETTE_NAME = argPalette || process.env.PALETTE ||
  (fs.existsSync(STYLE_FILE) ? JSON.parse(fs.readFileSync(STYLE_FILE, 'utf8')).palette : 'nuit');
const PAL = PALETTES[PALETTE_NAME];
if (!PAL) throw new Error(`Palette inconnue : ${PALETTE_NAME}. Choix : ${Object.keys(PALETTES).join(', ')}`);
const VARS = ':root{' + Object.entries(PAL).filter(([k]) => k !== 'label').map(([k, v]) => `--${k}:${v};`).join('') + '}';

const font = (f) => fs.readFileSync(path.join(ROOT, 'assets/fonts', f)).toString('base64');
const CSS = `
${VARS}
@font-face { font-family: 'Montserrat'; src: url(data:font/ttf;base64,${font('Montserrat.ttf')}); font-weight: 100 900; }
@font-face { font-family: 'Open Sans'; src: url(data:font/ttf;base64,${font('OpenSans.ttf')}); font-weight: 300 800; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1080px; height: 1350px; }
body { background: var(--bg); color: var(--text); font-family: 'Open Sans', sans-serif; overflow: hidden; }
.slide { position: relative; width: 1080px; height: 1350px; padding: 90px 90px 80px; display: flex; flex-direction: column;
  background: radial-gradient(circle at 85% 10%, var(--glow1), transparent 45%),
              radial-gradient(circle at 10% 95%, var(--glow2), transparent 45%), var(--bg); }
.slide::before { content: ''; position: absolute; inset: 0; opacity: .25;
  background-image: radial-gradient(var(--dots) 1.5px, transparent 1.5px); background-size: 36px 36px; }
.top { position: relative; display: flex; justify-content: space-between; align-items: center; }
.pill { font-family: 'Montserrat'; font-weight: 700; font-size: 26px; letter-spacing: 3px; text-transform: uppercase;
  color: var(--accent); border: 3px solid var(--accent); border-radius: 999px; padding: 12px 28px; }
.brand { font-family: 'Montserrat'; font-weight: 800; font-size: 30px; letter-spacing: 1px; display: flex; align-items: center; gap: 10px; }
.brand svg { width: 34px; height: 34px; }
.main { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: center; min-height: 0; }
.hl { color: var(--accent); }
h1 { font-family: 'Montserrat'; font-weight: 800; line-height: 1.08; letter-spacing: -1px; }
h2 { font-family: 'Montserrat'; font-weight: 800; line-height: 1.12; letter-spacing: -0.5px; }
.cover h1 { font-size: 104px; }
.sub { font-size: 44px; line-height: 1.35; color: var(--sub); margin-top: 44px; }
.swipe { position: relative; align-self: flex-start; font-family: 'Montserrat'; font-weight: 700; font-size: 32px;
  background: var(--accent); color: var(--ink); border-radius: 999px; padding: 18px 36px; }
.num { width: 120px; height: 120px; border-radius: 50%; background: var(--accent); color: var(--ink); font-family: 'Montserrat';
  font-weight: 800; font-size: 64px; display: flex; align-items: center; justify-content: center; margin-bottom: 48px; }
.content h2 { font-size: 76px; }
.keys { display: flex; flex-wrap: wrap; align-items: center; gap: 22px; margin-top: 56px; }
.key { font-family: 'Montserrat'; font-weight: 700; font-size: 52px; color: var(--keytext); background: var(--keybg);
  border: 3px solid var(--keyline); border-bottom: 12px solid var(--keyshadow); border-radius: 22px; padding: 20px 34px 14px; }
.plus { font-family: 'Montserrat'; font-weight: 800; font-size: 56px; color: var(--accent); }
.text { font-size: 46px; line-height: 1.45; color: var(--body); margin-top: 52px; }
.end h2 { font-size: 92px; }
.icon { width: 130px; height: 130px; margin-bottom: 44px; }
.note { margin-top: 56px; font-size: 36px; line-height: 1.45; color: var(--sub); border-left: 8px solid var(--accent); padding: 8px 0 8px 32px; }
.follow { margin-top: 56px; font-family: 'Montserrat'; font-weight: 700; font-size: 40px; line-height: 1.35; }
.bottom { position: relative; display: flex; justify-content: space-between; align-items: center;
  font-family: 'Montserrat'; font-weight: 700; font-size: 28px; color: var(--muted); margin-top: 30px; }
`;

const BOLT = `<svg viewBox="0 0 24 24"><path style="fill:var(--accent)" d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></svg>`;
const BOOKMARK = `<svg class="icon" viewBox="0 0 24 24"><path style="fill:var(--accent)" d="M6 2h12a1 1 0 0 1 1 1v19l-7-4.5L5 22V3a1 1 0 0 1 1-1z"/></svg>`;

const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = (s = '') => esc(s).replace(/\[\[(.+?)\]\]/g, '<span class="hl">$1</span>');
const keys = (k) => !k?.length ? '' :
  `<div class="keys">${k.map((x) => `<span class="key">${esc(x)}</span>`).join('<span class="plus">+</span>')}</div>`;

function frame(post, inner, cls, i, total, bottomExtra = '') {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<div class="slide ${cls}">
  <div class="top"><span class="pill">${esc(post.label || THEMES[post.theme] || '')}</span><span class="brand">${BOLT}FOKUS HACKS</span></div>
  <div class="main" id="main">${inner}</div>
  ${bottomExtra}
  <div class="bottom"><span>@fokus_hacks</span><span>${i} / ${total}</span></div>
</div></body></html>`;
}

function pages(post) {
  const total = post.slides.length + 2;
  const out = [];
  out.push(frame(post,
    `<h1>${rich(post.cover.title)}</h1>${post.cover.subtitle ? `<p class="sub">${rich(post.cover.subtitle)}</p>` : ''}`,
    'cover', 1, total, '<span class="swipe">Fais défiler &rarr;</span>'));
  post.slides.forEach((s, k) => {
    out.push(frame(post,
      `${s.num ? `<div class="num">${s.num}</div>` : ''}<h2>${rich(s.title)}</h2>${keys(s.keys)}${s.text ? `<p class="text">${rich(s.text)}</p>` : ''}`,
      'content', k + 2, total));
  });
  out.push(frame(post,
    `${BOOKMARK}<h2>Enregistre <span class="hl">ce post</span></h2>
     <p class="text">Pour le retrouver le jour où tu en auras besoin.</p>
     ${post.end?.note ? `<p class="note">${rich(post.end.note)}</p>` : ''}
     <p class="follow">Suis <span class="hl">@fokus_hacks</span> : un hack gratuit à chaque post.</p>`,
    'end', total, total));
  return out;
}

// Réduit la taille du texte si le contenu dépasse la hauteur disponible.
async function fit(page) {
  await page.evaluate(() => {
    const main = document.getElementById('main');
    let scale = 1;
    const els = [...main.querySelectorAll('h1,h2,.sub,.text,.note,.follow,.key,.plus')];
    const base = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
    while (main.scrollHeight > main.clientHeight + 1 && scale > 0.55) {
      scale -= 0.04;
      els.forEach((e, i) => { e.style.fontSize = base[i] * scale + 'px'; });
    }
  });
}

const args = process.argv.slice(2);
const all = args.includes('--all');
const only = args.filter((a) => !a.startsWith('--'));
const todo = posts.filter((p) => (only.length ? only.includes(p.id) : all || !fs.existsSync(path.join(OUT, p.id, '01.jpg'))));

if (!todo.length) { console.log('Rien à rendre : toutes les images existent déjà.'); process.exit(0); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
for (const post of todo) {
  const dir = path.join(OUT, post.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const list = pages(post);
  if (list.length > 10) throw new Error(`${post.id} : Instagram accepte 10 images maximum par carrousel.`);
  for (let i = 0; i < list.length; i++) {
    await page.setContent(list[i], { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await fit(page);
    await page.screenshot({ path: path.join(dir, String(i + 1).padStart(2, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  console.log(`✔ ${post.id} : ${list.length} images`);
}
await browser.close();
