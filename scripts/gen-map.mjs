import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'assets', 'tangerang-kecamatan.json'), 'utf8'));

let minLat = 999, maxLat = -999, minLng = 999, maxLng = -999;
for (const k of raw) {
  for (const ring of k.path) {
    for (const [lat, lng] of ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
  }
}

const W = 640, H = 500, PAD = 24;
const scaleX = (W - PAD * 2) / (maxLng - minLng);
const scaleY = (H - PAD * 2) / (maxLat - minLat);
const scale = Math.min(scaleX, scaleY);
const offsetX = (W - (maxLng - minLng) * scale) / 2;
const offsetY = (H - (maxLat - minLat) * scale) / 2;

const proj = (lat, lng) => [
  Math.round((offsetX + (lng - minLng) * scale) * 10) / 10,
  Math.round((offsetY + (maxLat - lat) * scale) * 10) / 10,
];

const simplify = (pts, tol = 1.6) => {
  if (pts.length <= 4) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = out[out.length - 1];
    const [x1, y1] = pts[i];
    if (Math.hypot(x1 - x0, y1 - y0) >= tol) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
};

const out = raw.map((k) => {
  const paths = k.path
    .map((ring) => {
      const pts = simplify(ring.map(([lat, lng]) => proj(lat, lng)));
      return 'M' + pts.map((p) => `${p[0]},${p[1]}`).join('L') + 'Z';
    })
    .join(' ');
  const [cx, cy] = proj(k.lat, k.lng);
  return {
    kode: k.kode,
    nama: k.nama === 'Pasarkemis' ? 'Pasar Kemis' : k.nama,
    cx,
    cy,
    d: paths,
  };
});

const tsContent = [
  '// Auto-generated lightweight SVG map data for 29 Kecamatan Kab. Tangerang',
  'export interface KecamatanSvgItem {',
  '  kode: string;',
  '  nama: string;',
  '  cx: number;',
  '  cy: number;',
  '  d: string;',
  '}',
  '',
  `export const TANGERANG_MAP_VIEWBOX = '0 0 ${W} ${H}';`,
  `export const KECAMATAN_SVG_DATA: KecamatanSvgItem[] = ${JSON.stringify(out)};`,
  '',
].join('\n');

fs.mkdirSync(path.join(rootDir, 'src', 'data'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'src', 'data', 'tangerangMapSvg.ts'), tsContent, 'utf8');
console.log('Generated tangerangMapSvg.ts:', tsContent.length, 'bytes,', out.length, 'kecamatan');
