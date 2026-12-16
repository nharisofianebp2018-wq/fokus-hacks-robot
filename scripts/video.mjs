// Transforme chaque carrousel en Reel vertical (1080 x 1920, MP4) avec ffmpeg, avec la musique d'ambiance
// libre de droits assets/musique/ambiance.m4a (remplaçable par n'importe quel fichier .m4a libre de droits).
// Usage : node scripts/video.mjs          -> seulement les posts dont les images ont changé
//         node scripts/video.mjs --all    -> tout refaire
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'output');
const { posts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/posts.json'), 'utf8'));
const { palette = 'nuit' } = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/style.json'), 'utf8'));
const BG = { nuit: '0x1E1E2F', ocean: '0x0B2545', violet: '0x17112B', neon: '0x0B0B0C', corail: '0xFFF6EE', blanc: '0xF6F7FB' }[palette] || '0x000000';

const COVER = 3.5, SLIDE = 3.2, FADE = 0.4; // secondes
const all = process.argv.includes('--all');

for (const post of posts) {
  const dir = path.join(OUT, post.id);
  if (!fs.existsSync(dir)) continue;
  const imgs = fs.readdirSync(dir).filter((f) => /^\d+\.jpg$/.test(f)).sort();
  if (imgs.length < 2) continue;

  // Empreinte des images : on ne refait la vidéo que si elles ont changé.
  const hash = crypto.createHash('sha256');
  imgs.forEach((f) => hash.update(fs.readFileSync(path.join(dir, f))));
  const musicFile = path.join(ROOT, 'assets/musique/ambiance.m4a');
  if (fs.existsSync(musicFile)) hash.update(fs.readFileSync(musicFile)); // nouvelle musique = nouvelles vidéos
  const sum = hash.digest('hex');
  const sumFile = path.join(dir, 'reel.sha256');
  const mp4 = path.join(dir, 'reel.mp4');
  if (!all && fs.existsSync(mp4) && fs.existsSync(sumFile) && fs.readFileSync(sumFile, 'utf8').trim() === sum) continue;

  const durs = imgs.map((_, i) => (i === 0 ? COVER : SLIDE));
  const args = ['-y', '-loglevel', 'error'];
  imgs.forEach((f, i) => args.push('-loop', '1', '-t', String(durs[i] + FADE), '-i', path.join(dir, f)));
  const music = path.join(ROOT, 'assets/musique/ambiance.m4a');
  if (fs.existsSync(music)) args.push('-stream_loop', '-1', '-i', music);
  else args.push('-f', 'lavfi', '-t', '1', '-i', 'anullsrc=r=44100:cl=stereo');

  // Chaque image (1080 x 1350) est centrée sur un fond 1080 x 1920 aux couleurs de la page.
  const parts = imgs.map((_, i) =>
    `[${i}:v]scale=1080:1350,pad=1080:1920:0:285:color=${BG},setsar=1,fps=30,format=yuv420p[v${i}]`);
  let last = 'v0', offset = 0;
  for (let i = 1; i < imgs.length; i++) {
    offset += durs[i - 1];
    const outLabel = i === imgs.length - 1 ? 'vout' : `x${i}`;
    parts.push(`[${last}][v${i}]xfade=transition=slideleft:duration=${FADE}:offset=${offset.toFixed(2)}[${outLabel}]`);
    last = outLabel;
  }
  const total = durs.reduce((a, b) => a + b, 0);
  const audio = imgs.length; // index de la piste audio silencieuse
  parts.push(`[${audio}:a]apad,atrim=0:${total.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(total - 1.5).toFixed(2)}:d=1.5[aout]`);

  args.push('-filter_complex', parts.join(';'), '-map', '[vout]', '-map', '[aout]',
    '-t', total.toFixed(2), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'medium', '-crf', '20',
    '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', mp4);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  fs.writeFileSync(sumFile, sum + '\n');
  console.log(`✔ ${post.id} : Reel de ${total.toFixed(1)} s`);
}
