'use strict';
// Visages des Mokas, communs à la carte et aux écrans Métiers et Mokas.
const TEINTES = ['#c3d3cf', '#dd9f68', '#a9cbdc', '#cf98a0', '#b3a5d6', '#a4cc85', '#f0b9a4'];
const teinteDe = (id) => TEINTES[[...id].reduce((s, x) => (s * 31 + x.codePointAt(0)) >>> 0, 7) % TEINTES.length];
// Les images du jeu ont beaucoup de vide autour du Moka : on garde le carré qui le contient.
const cadres = new Map();
async function cadrerVisage(img, src) {
  if (!cadres.has(src)) cadres.set(src, (async () => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = i.width; c.height = i.height; x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let g = c.width, h1 = c.height, r = -1, b = -1;
    for (let v = 0; v < c.height; v++) for (let u = 0; u < c.width; u++) if (d[(v * c.width + u) * 4 + 3] > 20) { g = Math.min(g, u); h1 = Math.min(h1, v); r = Math.max(r, u); b = Math.max(b, v); }
    if (r < 0) return src;
    const cote = Math.max(r - g, b - h1) + 1, marge = cote * 0.16, t = cote + 2 * marge;
    const f = document.createElement('canvas'); f.width = f.height = 152;
    const y = f.getContext('2d'); y.imageSmoothingEnabled = false;
    y.drawImage(i, (g + r + 1 - t) / 2, (h1 + b + 1 - t) / 2, t, t, 0, 0, 152, 152);
    return f.toDataURL();
  })().catch(() => src));
  const s = await cadres.get(src);
  if (img.src !== s) img.src = s;
}
function visage(src) { const i = new Image(); i.alt = ''; i.src = src; cadrerVisage(i, src); return i; }
