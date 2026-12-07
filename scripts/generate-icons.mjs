/**
 * Genera los Ã­conos PWA, el apple-touch-icon, el favicon SVG y las pantallas de inicio iOS
 * sin dependencias externas (rasterizado propio + codificador PNG con zlib de Node).
 *
 * Uso: npm run icons   (los archivos quedan en public/)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');

const BG = [0x18, 0x18, 0x1b];
const ACCENT = [0xfa, 0xcc, 0x15];

// ---------- Logo: huella (suela) + regla, en coordenadas 0..1 ----------

const heel = { x: 0.585, y: 0.7, r: 0.115 };
const toe = { x: 0.6, y: 0.33, r: 0.155 };
const arch = { x: 0.3, y: 0.54, r: 0.19 };

/** PolÃ­gono tangente exterior entre dos cÃ­rculos (cÃ¡psula asimÃ©trica). */
function capsuleQuad(c1, c2) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  const u = [dx / d, dy / d];
  const v = [-u[1], u[0]];
  const h = (c1.r - c2.r) / d;
  const k = Math.sqrt(1 - h * h);
  const n1 = [h * u[0] + k * v[0], h * u[1] + k * v[1]];
  const n2 = [h * u[0] - k * v[0], h * u[1] - k * v[1]];
  return [
    [c1.x + c1.r * n1[0], c1.y + c1.r * n1[1]],
    [c2.x + c2.r * n1[0], c2.y + c2.r * n1[1]],
    [c2.x + c2.r * n2[0], c2.y + c2.r * n2[1]],
    [c1.x + c1.r * n2[0], c1.y + c1.r * n2[1]],
  ];
}
const quad = capsuleQuad(heel, toe);

function inCircle(c, x, y) {
  return (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r;
}
function inConvex(poly, x, y) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (cross !== 0) {
      const s = Math.sign(cross);
      if (sign === 0) sign = s;
      else if (s !== sign) return false;
    }
  }
  return true;
}

const RULER = [{ x0: 0.25, x1: 0.274, y0: 0.2, y1: 0.8 }];
for (let i = 0; i < 9; i++) {
  const y = 0.22 + i * 0.065;
  RULER.push({ x0: 0.272, x1: i % 2 === 0 ? 0.355 : 0.325, y0: y - 0.011, y1: y + 0.011 });
}

function inLogo(x, y) {
  for (const r of RULER) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  const sole = inCircle(heel, x, y) || inCircle(toe, x, y) || inConvex(quad, x, y);
  return sole && !inCircle(arch, x, y);
}

// ---------- Rasterizado ----------

/** Dibuja el logo (con antialiasing 4Ã—4) en un buffer RGBA de sizeÃ—size. */
function renderTile(size, scale = 1) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let hit = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (px + (sx + 0.5) / SS) / size;
          const v = (py + (sy + 0.5) / SS) / size;
          const x = 0.5 + (u - 0.5) / scale;
          const y = 0.5 + (v - 0.5) / scale;
          if (inLogo(x, y)) hit++;
        }
      }
      const a = hit / (SS * SS);
      const i = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) buf[i + c] = Math.round(BG[c] * (1 - a) + ACCENT[c] * a);
      buf[i + 3] = 255;
    }
  }
  return buf;
}

function solid(w, h) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = BG[0];
    buf[i * 4 + 1] = BG[1];
    buf[i * 4 + 2] = BG[2];
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

function blit(dst, dw, src, sw, ox, oy) {
  for (let y = 0; y < sw; y++) src.copy(dst, ((oy + y) * dw + ox) * 4, y * sw * 4, (y + 1) * sw * 4);
}

// ---------- PNG ----------

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // profundidad
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function write(rel, data) {
  const p = join(PUBLIC, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, data);
  console.log(`âœ“ public/${rel} (${(data.length / 1024).toFixed(1)} KB)`);
}

// ---------- Salidas ----------

for (const s of [64, 192, 512]) write(`pwa-${s}x${s}.png`, encodePng(s, s, renderTile(s)));
// Maskable: el contenido se reduce al 80 % para respetar la zona segura.
write('maskable-icon-512x512.png', encodePng(512, 512, renderTile(512, 0.8)));
write('apple-touch-icon-180x180.png', encodePng(180, 180, renderTile(180, 0.9)));

const SPLASH = [
  [1170, 2532],
  [1179, 2556],
  [1290, 2796],
  [1125, 2436],
  [750, 1334],
];
for (const [w, h] of SPLASH) {
  const canvas = solid(w, h);
  const tile = Math.round(w * 0.42);
  blit(canvas, w, renderTile(tile), tile, Math.round((w - tile) / 2), Math.round(h * 0.42 - tile / 2));
  write(`splash/splash-${w}x${h}.png`, encodePng(w, h, canvas));
}

// Favicon SVG con las mismas formas.
const f = (n) => +(n * 100).toFixed(2);
const ruler = RULER.map((r) => `<rect x="${f(r.x0)}" y="${f(r.y0)}" width="${f(r.x1 - r.x0)}" height="${f(r.y1 - r.y0)}"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="22" fill="#18181b"/>
<mask id="m"><rect width="100" height="100" fill="#fff"/><circle cx="${f(arch.x)}" cy="${f(arch.y)}" r="${f(arch.r)}" fill="#000"/></mask>
<g fill="#facc15">${ruler}<g mask="url(#m)"><circle cx="${f(heel.x)}" cy="${f(heel.y)}" r="${f(heel.r)}"/><circle cx="${f(toe.x)}" cy="${f(toe.y)}" r="${f(toe.r)}"/><polygon points="${quad
  .map(([x, y]) => `${f(x)},${f(y)}`)
  .join(' ')}"/></g></g>
</svg>
`;
write('favicon.svg', Buffer.from(svg));
