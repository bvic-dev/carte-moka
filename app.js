'use strict';
const $ = (id) => document.getElementById(id);
const { cells, width: W, height: H } = window.CARTE;
const cellById = new Map(cells.map((c) => [c.id, c]));

/* ---------- Données : fichier publié + modifications locales ---------- */
const CLE = 'carte-moka-v1';
const editable = true; // chacun complète sa propre carte, gardée dans son navigateur

const EPUISES = window.EPUISES || {};
const maintenant = () => new Date().toISOString();
function lireLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE));
    if (v && Array.isArray(v.ajouts)) {
      // Ancien format : une liste « retraits » sans date.
      const epuises = v.epuises || Object.fromEntries((v.retraits || []).map((id) => [id, maintenant()]));
      const liste = (x) => (Array.isArray(x) ? x : []);
      return { ajouts: v.ajouts, epuises, zaaps: liste(v.zaaps), villages: liste(v.villages), portails: liste(v.portails), pnj: liste(v.pnj), berger: cellById.has(v.berger?.cell) ? v.berger : null,
        monstres: v.monstres || {}, battus: v.battus || {}, rares: liste(v.rares), faune: v.faune || {}, failles: liste(v.failles).filter(estFaille), groupes: relireGroupes(v.groupes) };
    }
  } catch { /* stockage absent ou illisible : on repart de zéro */ }
  return { ajouts: [], epuises: {}, zaaps: [], villages: [], portails: [], pnj: [], berger: null, monstres: {}, battus: {}, rares: [], faune: {}, failles: [], groupes: {} };
}
// Groupes de monstres battus par map, d'après la numérotation du jeu (groupes-calcul.js).
function relireGroupes(par) {
  return Object.fromEntries(Object.entries(par && typeof par === 'object' ? par : {}).map(([cell, f]) => [cell, cellById.has(cell) ? GroupesCalcul.relire(f) : null]).filter(([, f]) => f));
}
const local = lireLocal();
const publies = new Map(window.GISEMENTS.map((s) => [s.id, s]));
// Ce qui a été publié depuis n'a plus à rester dans les modifications locales.
local.ajouts = local.ajouts.filter((s) => !publies.has(s.id) || (s.vu || '') > (publies.get(s.id).vu || ''));
for (const [id, d] of Object.entries(local.epuises)) if ((EPUISES[id] || '') >= d) delete local.epuises[id];

// Un zaap par cellule. Son code n'est connu qu'une fois découvert en jeu.
const zaapsPublies = new Map((window.ZAAPS || []).map((z) => [z.cell, z]));
local.zaaps = local.zaaps.filter((z) => !zaapsPublies.has(z.cell) || (z.code && !zaapsPublies.get(z.cell).code));
function zaaps() {
  const m = new Map(zaapsPublies);
  for (const z of local.zaaps) m.set(z.cell, z);
  return [...m.values()].filter((z) => cellById.has(z.cell));
}

const nomBiome = (b) => (window.BIOMES[b] || [b])[0];
const nomZaap = (b) => (window.NOMS_ZAAPS || {})[b] || nomBiome(b);
const nomDuZaap = (z) => nomZaap(cellById.get(z.cell).b);

// Les villages sont permanents, les portails de donjon expirent : ces derniers ne sont jamais publiés.
const villagesPublies = new Set((window.VILLAGES || []).map((v) => v.cell));
local.villages = local.villages.filter((v) => !villagesPublies.has(v.cell));
const villages = () => [...[...villagesPublies].map((cell) => ({ cell })), ...local.villages].filter((v) => cellById.has(v.cell));
// Un PNJ est reconnu à son nom : revu ailleurs, il a déménagé.
const pnjPublies = new Map((window.PNJ || []).map((p) => [p.nom, p]));
local.pnj = local.pnj.filter((p) => pnjPublies.get(p.nom)?.cell !== p.cell);
function pnj() {
  const m = new Map(pnjPublies);
  for (const p of local.pnj) m.set(p.nom, { ...m.get(p.nom), ...p });
  return [...m.values()].filter((p) => cellById.has(p.cell));
}
// Le Berger : ses cases possibles, plus le dernier endroit où il a été vu ({ cell, vu, etat, parti }).
const casesBerger = cells.filter((c) => c.b === window.BIOME_BERGER).map((c) => c.id);
const bergers = () => [...new Set([...casesBerger, ...(local.berger ? [local.berger.cell] : [])])]
  .map((cell) => (cell === local.berger?.cell ? local.berger : { cell }));
const bergerPresume = (b) => !!b.vu && !b.parti && Date.now() - Date.parse(b.vu) < 36e5;
const ETATS_BERGER = { available: 'disponible', preparing: 'combat en préparation', fighting: 'en combat', respawning: 'vaincu, il va réapparaître' };
function vuBerger(b) {
  const quand = ilYA(b.vu) === 'Vu aujourd’hui' ? `Vu ici à ${heure(b.vu)}` : ilYA(b.vu).replace('Vu', 'Vu ici');
  return b.parti ? `${quand}, reparti depuis` : [quand, ETATS_BERGER[b.etat]].filter(Boolean).join(', ');
}
// Monstres rares. Un identifiant « espece:champ » est une variante que la carte ne connaît pas encore.
const estRare = (id) => !(id in window.MONSTRES); // rare connu, variante, ou monstre absent du jeu actuel
function nomMonstre(id) {
  const [espece, variante] = id.split(':');
  return window.MONSTRES_RARES[id] || `${window.MONSTRES[espece] || nomDepuisCle(espece)} (${variante || 'inconnu'})`;
}
const rares = () => local.rares.filter((r) => cellById.has(r.cell));
const niveaux = (m) => (m.min == null ? '' : m.min === m.max ? `niv. ${m.min}` : `niv. ${m.min} à ${m.max}`);
const vuIci = (iso) => (ilYA(iso) === 'Vu aujourd’hui' ? `Vu ici à ${heure(iso)}` : ilYA(iso).replace('Vu', 'Vu ici'));
// Failles des Ravaudeurs : où elles ont été croisées, leur rôle, et la map où mène le fil doré (« vers »).
const ROLES_FAILLE = { source: 'Source de la faille', miner: 'Gisement bloqué', patrol: 'Ronde de Sécateur', outpost: 'Poste de garde', capture: 'Prise en attente', convoy: 'Convoi chargé', withdrawal: 'Retrait en cours' };
const failles = () => local.failles.filter((f) => cellById.has(f.cell));
const nomFaille = (f) => ROLES_FAILLE[f.role] || 'Fil doré';
const recente = (x) => Date.now() - Date.parse(x.vu) < 36e5;
function detailFaille(f) {
  const but = cellById.get(f.vers), fin = f.fin * 1000;
  return [f.rompu ? 'fil rompu' : but ? `le fil mène à ${coord(but)}` : '', f.captif ? 'groupe captif' : '', f.minerai ? `${f.minerai} minerais volés` : '', f.etat === 'respawning' ? 'groupe battu' : '',
    fin > Date.now() ? `prochaine étape à ${heure(fin)}` : '', vuIci(f.vu)].filter(Boolean).join(' · ');
}
// Le jeu met un « rift » vide sur les groupes ordinaires, et « rompu » seul une fois la faille finie : sans rôle, ni fil, ni rien d'autre, ce n'est pas une faille.
function estFaille(f) { return !!(f && (f.role || f.vers || f.captif || f.minerai || f.fin)); }
// Une faille n'est gardée que sous une forme connue : le relevé et les sauvegardes viennent d'ailleurs.
function nettoyerFaille(f, cell, vu) {
  const mot = (x) => (typeof x === 'string' && /^[\w-]{1,80}$/.test(x) ? x : null), nb = (x) => (Number.isFinite(x) && x > 0 ? x : null);
  return { cell, vu, role: mot(f?.role), vers: cellById.has(f?.vers) ? f.vers : null, rompu: f?.rompu === true, captif: f?.captif === true, minerai: nb(f?.minerai), fin: nb(f?.fin), etat: mot(f?.etat) };
}
const ouvert = (p) => Date.parse(p.expire) > Date.now();
const portails = () => local.portails.filter((p) => cellById.has(p.cell) && ouvert(p));

function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(local)); return true; } catch { return false; }
}
const epuiseLe = (id) => [EPUISES[id] || '', local.epuises[id] || ''].sort()[1];
// Un gisement épuisé ne revient que s'il a été récolté après avoir été marqué vide.
const actif = (s) => !epuiseLe(s.id) || (s.vu || '') > epuiseLe(s.id);
function gisements() {
  const m = new Map(publies);
  for (const s of local.ajouts) m.set(s.id, s);
  return [...m.values()].filter((s) => cellById.has(s.cell) && actif(s));
}
function ilYA(iso) {
  const jour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const n = Math.round((jour(new Date()) - jour(new Date(iso))) / 864e5);
  if (Number.isNaN(n)) return '';
  return n <= 0 ? 'Vu aujourd’hui' : n === 1 ? 'Vu hier' : `Vu il y a ${n} jours`;
}
function hashCouleur(t) {
  let h = 0;
  for (const c of t) h = (h * 31 + c.codePointAt(0)) % 360;
  return `hsl(${h} 62% 56%)`;
}
function ressource(s) {
  const r = window.RESSOURCES[s.resource];
  if (r) return r;
  const nom = s.nom || s.resource.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
  return { nom, metier: window.METIERS[s.metier] ? s.metier : 'other', couleur: hashCouleur(s.resource) };
}
function catalogue() {
  const m = new Map(Object.entries(window.RESSOURCES).map(([code, r]) => [code, { code, ...r, n: 0 }]));
  for (const s of gisements()) {
    if (!m.has(s.resource)) m.set(s.resource, { code: s.resource, ...ressource(s), n: 0 });
    m.get(s.resource).n++;
  }
  return [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/* ---------- Symboles ---------- */
const FORMES = {
  patte: ['M12 11c4 0 7 4 7 7.5 0 5-4 3-7 3s-7 2-7-3C5 15 8 11 12 11zM4 6a2.2 2.7 0 1 0 .01 0zM9 1.5a2.2 2.7 0 1 0 .01 0zM15 1.5a2.2 2.7 0 1 0 .01 0zM20 6a2.2 2.7 0 1 0 .01 0z', ''],
  mining: ['M7 3h10l5 7-10 12L2 10z', 'M2 10h20M8 10l4 11 4-11'],
  logging: ['M12 1l8 11h-4l4 6h-6v5h-4v-5H4l4-6H4z', ''],
  farmer: ['M12 23C3 17 3 8 12 1c9 7 9 16 0 22z', 'M12 8v14M12 14l4-4M12 17l-4-4'],
  other: ['M12 2a10 10 0 1 0 .01 0z', ''],
  zaap: ['M2 22V11a10 10 0 0 1 20 0v11h-6V11a4 4 0 0 0-8 0v11z', 'M12 11v8M9 15h6'],
  donjon: ['M12 1c6 0 9 5 9 11s-3 11-9 11-9-5-9-11 3-11 9-11z', 'M12 6a6 6 0 1 1-5 6M12 10a2 2 0 1 0 2 2'],
  pnj: ['M12 1.5a5 5 0 1 1-.01 0zM3 22c0-6 4-9 9-9s9 3 9 9z', ''],
  rare: ['M12 1l3.2 7.3 7.8.7-5.9 5.3L18.8 22 12 18l-6.800 4 1.700-7.700L1 9l7.800-.7z', ''],
  faille: ['M4 1.5h16v5l-3 1.500v8l3 1.500v5H4v-5l3-1.500V8L4 6.500z', 'M7 9.500l10 2M7 12.500l10 2'],
  berger: ['M8 22V8.5a5.5 5.5 0 0 1 11 0V12h-4V8.5a1.5 1.5 0 0 0-3 0V22z', ''],
  village: ['M12 2l10 9h-3v11H5V11H2z', 'M10 22v-7h4v7'],
};
// Lieux affichés en plus des ressources. Le code sert de clé dans les filtres ;
// « # » évite tout conflit avec une ressource du jeu.
const LIEUX = [
  { code: '#zaap', nom: 'Zaap', metier: 'zaap', couleur: '#25c9a5', liste: zaaps,
    nomDe: (z) => `Zaap : ${nomDuZaap(z)}`, titre: (z) => ` · ${nomDuZaap(z)}`,
    detail: (z) => (z.code ? 'Découvert' : 'Repéré, pas encore découvert') },
  { code: '#donjon', nom: 'Donjon', metier: 'donjon', couleur: '#9a6bff', liste: portails,
    titre: (p) => ` · ${nomDonjon(p)}, jusqu’à ${heure(p.expire)}`, detail: (p) => `${nomDonjon(p)} · ${duree(p)}` },
  { code: '#village', nom: 'Village', metier: 'village', couleur: '#ef8a62', liste: villages, detail: () => '' },
  { code: '#rare', nom: 'Monstre rare', pluriel: 'Monstres rares', metier: 'rare', couleur: '#ff5252', liste: rares,
    pale: (r) => Date.now() - Date.parse(r.vu) > 36e5, nomDe: (r) => nomMonstre(r.id),
    titre: (r) => ` · ${nomMonstre(r.id)}, ${vuIci(r.vu).toLowerCase()}`, detail: (r) => [vuIci(r.vu), niveaux(r)].filter(Boolean).join(', ') },
  { code: '#faille', nom: 'Faille', pluriel: 'Failles et fils dorés', metier: 'faille', couleur: '#ffdd66', liste: failles,
    pale: (f) => !recente(f), nomDe: nomFaille, titre: (f) => ` · ${nomFaille(f)}, ${detailFaille(f)}`, detail: detailFaille },
  { code: '#pnj', nom: 'PNJ', pluriel: 'PNJ', metier: 'pnj', couleur: '#ffd23f', liste: pnj,
    titre: (p) => ` · ${p.nom}`, detail: (p) => (p.quete ? `Quête : ${p.quete}` : '') },
  { code: '#berger', nom: 'Berger', pluriel: 'Berger (cases possibles)', metier: 'berger', couleur: '#f06fa8', pale: (b) => !bergerPresume(b),
    liste: bergers, titre: (b) => (b.vu ? ` · ${vuBerger(b)}` : ' · passage possible'),
    detail: (b) => (b.vu ? vuBerger(b) : 'Passage possible : il se déplace dans la Prairie divine') },
];
const nomDonjon = (p) => (window.DONJONS || {})[p.donjon] || nomDepuisCle(p.donjon);
const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function duree(p) {
  const avant = Date.parse(p.ouvre) - Date.now();
  const minutes = (ms) => { const n = Math.max(1, Math.ceil(ms / 6e4)); return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}`; };
  return avant > 0 ? `ouvre dans ${minutes(avant)}` : `encore ${minutes(Date.parse(p.expire) - Date.now())}, jusqu’à ${heure(p.expire)}`;
}
function symbole(r) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const [forme, reflet] = FORMES[r.metier] || FORMES.other;
  for (const [cls, d] of [['halo', forme], ['forme', forme], ['reflet', reflet]]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', cls);
    p.setAttribute('d', d);
    if (cls === 'forme') p.style.fill = r.couleur;
    svg.append(p);
  }
  return svg;
}
function el(tag, props = {}, ...enfants) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...enfants);
  return e;
}

/* ---------- Géométrie de la carte ---------- */
const parBiome = new Map();
const aretes = new Map();
for (const c of cells) {
  const path = new Path2D();
  const p = c.p;
  for (let i = 0; i < p.length; i += 2) {
    i ? path.lineTo(p[i], p[i + 1]) : path.moveTo(p[0], p[1]);
    const j = (i + 2) % p.length;
    const a = `${p[i]},${p[i + 1]}`, b = `${p[j]},${p[j + 1]}`;
    if (a === b) continue;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    const e = aretes.get(k);
    if (e) e.biomes.push(c.b);
    else aretes.set(k, { x1: p[i], y1: p[i + 1], x2: p[j], y2: p[j + 1], biomes: [c.b] });
  }
  path.closePath();
  c.path = path;
  if (!parBiome.has(c.b)) parBiome.set(c.b, new Path2D());
  parBiome.get(c.b).addPath(path);
}
const cotes = new Path2D(), frontieres = new Path2D(), grille = new Path2D();
for (const e of aretes.values()) {
  const cible = e.biomes.length === 1 ? cotes : e.biomes[0] !== e.biomes[1] ? frontieres : grille;
  cible.moveTo(e.x1, e.y1);
  cible.lineTo(e.x2, e.y2);
}
const contours = new Map();
function contourBiome(b) { // les bords du biome, sans les cases à l'intérieur
  if (!contours.has(b)) {
    const p = new Path2D();
    for (const e of aretes.values()) if (e.biomes.filter((x) => x === b).length === 1) { p.moveTo(e.x1, e.y1); p.lineTo(e.x2, e.y2); }
    contours.set(b, p);
  }
  return contours.get(b);
}
function celluleEn(x, y) {
  return cells.find(({ p }) => {
    let dedans = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) dedans = !dedans;
    }
    return dedans;
  });
}

/* ---------- Vue ---------- */
const zone = $('carte'), canvas = $('fond'), ctx = canvas.getContext('2d');
const vue = { k: 1, x: 0, y: 0 };
let trajet = null, gpsPret = false, moi = null, avancee = null; // renseignés par l'extension
const parIndices = (l) => { const p = new Path2D(); l.forEach((i) => cells[i] && p.addPath(cells[i].path)); return p; };
let nuances = null; // [[tracé, couleur]] : fréquence d'une ressource par biome
let zoneVisee = null; // tracé de la zone mise en avant (biome ou rectangle)
let choisie = null, survolee = null, biomeSurvole = null, reperes = [], prevu = false;
const masquees = new Set();
const mobile = () => innerWidth <= 700;
const zoomMin = () => Math.min(innerWidth / W, innerHeight / H) * 0.8;

function demander() {
  if (prevu) return;
  prevu = true;
  requestAnimationFrame(() => { prevu = false; dessiner(); });
}
function dessiner() {
  const dpr = devicePixelRatio || 1;
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2b6478';
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * vue.k, 0, 0, dpr * vue.k, dpr * vue.x, dpr * vue.y);
  ctx.lineJoin = ctx.lineCap = 'round';
  // Courbes de profondeur autour des côtes.
  for (const [l, c] of [[26, '#316c80'], [17, '#397689'], [9, '#468496'], [3.5, '#6ba3b1']]) {
    ctx.lineWidth = l; ctx.strokeStyle = c; ctx.stroke(cotes);
  }
  for (const [b, path] of parBiome) {
    ctx.fillStyle = ctx.strokeStyle = (window.BIOMES[b] || ['', '#bbbbbb'])[1];
    ctx.lineWidth = 0.35;
    ctx.fill(path); ctx.stroke(path);
  }
  const px = 1 / vue.k;
  ctx.strokeStyle = `rgba(20,48,58,${Math.min(0.28, 0.05 * vue.k)})`; ctx.lineWidth = 0.7 * px; ctx.stroke(grille);
  ctx.strokeStyle = 'rgba(20,48,58,.42)'; ctx.lineWidth = px; ctx.stroke(frontieres);
  ctx.strokeStyle = '#14303a'; ctx.lineWidth = 1.5 * px; ctx.stroke(cotes);
  if (zoneVisee) {
    if (nuances) for (const [p, c] of nuances) { ctx.fillStyle = c; ctx.fill(p); }
    else { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(zoneVisee); }
    ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 1.5 * px; ctx.stroke(zoneVisee);
  }
  if (farmVisible) for (const [p, c] of couleursFarm) {
    ctx.fillStyle = c; ctx.fill(p);
    ctx.strokeStyle = 'rgba(20,48,58,.6)'; ctx.lineWidth = px; ctx.stroke(p);
  }
  if (avancee) {
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fill(avancee.aFaire);
    ctx.fillStyle = 'rgba(47,158,91,.65)'; ctx.fill(avancee.vues);
    ctx.strokeStyle = 'rgba(20,48,58,.45)'; ctx.lineWidth = px; ctx.stroke(avancee.aFaire); ctx.stroke(avancee.vues);
  }
  if (biomeSurvole) {
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill(parBiome.get(biomeSurvole));
    ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 1.5 * px; ctx.stroke(contourBiome(biomeSurvole));
  }
  if (survolee) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill(modeBiome ? parBiome.get(survolee.b) : survolee.path); }
  if (choisie) {
    ctx.fillStyle = 'rgba(255,197,61,.45)'; ctx.fill(choisie.path);
    ctx.strokeStyle = '#14303a'; ctx.lineWidth = 5 * px; ctx.stroke(choisie.path);
    ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 2.5 * px; ctx.stroke(choisie.path);
  }
  if (groupesFaune.length) {
    placerFaune();
    for (const g of groupesFaune) g.el.style.transform = `translate(${g.c[0] * vue.k + vue.x}px,${g.c[1] * vue.k + vue.y}px) translate(-50%,-50%)`;
  }
  for (const c of caravanes) { // trait plein : déjà parcouru ; pointillés : à venir
    const p = positionCaravane(c), pts = c.route.map((id) => cellById.get(id).c);
    for (const [liste, tirets] of [[[...pts.slice(0, p.i + 1), p.xy], []], [[p.xy, ...pts.slice(p.i + 1)], [7 * px, 6 * px]]]) {
      ctx.beginPath();
      liste.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      ctx.setLineDash(tirets);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * px; ctx.stroke();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3 * px; ctx.stroke();
    }
    ctx.setLineDash([]);
    c.el.style.transform = `translate(${p.xy[0] * vue.k + vue.x}px,${p.xy[1] * vue.k + vue.y}px)`;
  }
  globalThis.dessinerRecolteurs?.(px); // carte-mokas.js
  if (avancee) { // parcours complet du scan ; le déplacement en cours est dessiné par-dessus
    ctx.beginPath();
    avancee.parcours.forEach((c, i) => (i ? ctx.lineTo(...c.c) : ctx.moveTo(...c.c)));
    ctx.strokeStyle = '#14303a'; ctx.lineWidth = 2 * px; ctx.setLineDash([6 * px, 5 * px]); ctx.stroke(); ctx.setLineDash([]);
  }
  // Fils dorés : d'une faille vers la map où mène son fil. Rouge si le fil est rompu, plus pâle après une heure.
  if (!masquees.has('#faille')) for (const f of failles()) {
    const de = cellById.get(f.cell).c, but = cellById.get(f.vers)?.c;
    if (!but) continue;
    ctx.globalAlpha = recente(f) ? 1 : 0.45;
    for (const [c, l, tirets] of [['#14303a', 6, []], [f.rompu ? '#e0705a' : '#ffdd66', 3, [6 * px, 6 * px]]]) {
      ctx.beginPath(); ctx.moveTo(...de); ctx.lineTo(...but);
      ctx.strokeStyle = c; ctx.lineWidth = l * px; ctx.setLineDash(tirets); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (trajet) {
    const pts = trajet.etapes.map((e) => cellById.get(e.id)).filter(Boolean);
    for (const [c, l] of [['#14303a', 6], ['#ffc53d', 3]]) {
      ctx.strokeStyle = c; ctx.lineWidth = l * px;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(...p.c) : ctx.moveTo(...p.c)));
      ctx.stroke();
    }
  }
  if (selection?.a) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [x, y] = selection.de, l = selection.a[0] - x, h2 = selection.a[1] - y;
    ctx.fillStyle = 'rgba(255,197,61,.25)'; ctx.fillRect(x, y, l, h2);
    ctx.strokeStyle = '#14303a'; ctx.lineWidth = 2; ctx.strokeRect(x, y, l, h2);
  }
  const t = Math.max(17, Math.min(30, 13 + vue.k * 3));
  $('reperes').style.setProperty('--t', `${t}px`);
  if (moi) $('moi').style.transform = `translate(${moi.c[0] * vue.k + vue.x}px,${moi.c[1] * vue.k + vue.y}px)`;
  for (const r of reperes) {
    const x = r.cell.c[0] * vue.k + vue.x + r.dx * t, y = r.cell.c[1] * vue.k + vue.y + r.dy * t;
    r.el.style.transform = `translate(${x}px,${y}px)`;
    r.el.classList.toggle('actif', r.cell === choisie);
  }
}
function borner() {
  vue.x = Math.min(innerWidth * 0.8, Math.max(innerWidth * 0.2 - W * vue.k, vue.x));
  vue.y = Math.min(innerHeight * 0.8, Math.max(innerHeight * 0.2 - H * vue.k, vue.y));
}
function zoomer(f, cx = innerWidth / 2, cy = innerHeight / 2) {
  const k = Math.max(zoomMin(), Math.min(24, vue.k * f));
  vue.x = cx - ((cx - vue.x) * k) / vue.k;
  vue.y = cy - ((cy - vue.y) * k) / vue.k;
  vue.k = k;
  borner(); demander();
}
function cadrer(x1, y1, x2, y2, max = 24) {
  const g = mobile() ? 12 : 342, d = mobile() ? 12 : 70, h = mobile() ? 150 : 84, b = mobile() ? 80 : 24; // place du panneau et de la barre de menu
  const lw = innerWidth - g - d, lh = Math.max(120, innerHeight - h - b);
  vue.k = Math.max(zoomMin(), Math.min(max, lw / (x2 - x1), lh / (y2 - y1)));
  vue.x = g + lw / 2 - ((x1 + x2) / 2) * vue.k;
  vue.y = h + lh / 2 - ((y1 + y2) / 2) * vue.k;
  demander();
}
const monde = () => cadrer(8, 25, 585, 549);
const allerA = (x, y) => cadrer(x - 45, y - 45, x + 45, y + 45, 9);

/* ---------- Repères et filtres ---------- */
function majReperes() {
  const groupes = new Map();
  for (const s of gisements()) {
    if (masquees.has(s.resource)) continue;
    if (!groupes.has(s.cell)) groupes.set(s.cell, []);
    groupes.get(s.cell).push({ r: ressource(s), detail: s.reste != null ? ` · ${s.reste} restant${s.reste > 1 ? 's' : ''}` : '' });
  }
  for (const lieu of LIEUX) {
    if (masquees.has(lieu.code)) continue;
    for (const x of lieu.liste()) groupes.set(x.cell, [{ r: lieu, detail: lieu.titre ? lieu.titre(x) : '', pale: lieu.pale?.(x) }, ...(groupes.get(x.cell) || [])]);
  }
  reperes = [];
  for (const [id, liste] of groupes) {
    const cell = cellById.get(id);
    liste.forEach(({ r, detail, pale }, i) => {
      const a = (i / liste.length) * 2 * Math.PI, ray = liste.length > 1 ? 0.35 + liste.length * 0.1 : 0;
      const b = el('button', { type: 'button', className: pale ? 'repere possible' : 'repere', title: `${r.nom}${detail} (${coord(cell)})` }, symbole(r));
      b.setAttribute('aria-label', b.title);
      b.onclick = () => choisir(cell);
      reperes.push({ lieu: !!r.liste, el: b, cell, dx: Math.cos(a) * ray, dy: Math.sin(a) * ray });
    });
  }
  $('reperes').replaceChildren(...reperes.map((r) => r.el));
  demander();
}
let donjonsAffiches = 0;
function majListe() {
  donjonsAffiches = portails().length;
  // Sans aucun gisement connu, une liste de zéros n'aide pas : « Ressources par zone » dit où chercher.
  const nbGis = gisements().length, cat = nbGis ? catalogue() : [];
  $('total').textContent = nbGis ? `(${nbGis} gisements)` : '';
  $('sans-gisement').hidden = nbGis > 0;
  majChasse();
  majMonstres();
  majFarm();
  const groupes = [['Lieux', LIEUX.map((l) => ({ ...l, nom: l.pluriel || `${l.nom}s`, n: l.liste().length }))],
    ...Object.entries(window.METIERS).map(([m, titre]) => [titre, cat.filter((r) => r.metier === m)])];
  // Les monstres se masquent au même endroit que le reste.
  const cocheFaune = el('input', { type: 'checkbox', checked: fauneVisible });
  cocheFaune.onchange = () => montrerFaune(cocheFaune.checked);
  const patte = symbole({ metier: 'patte', couleur: '#8fd6a4' }), ligneFaune = el('label', { className: 'ligne' }, cocheFaune, patte, el('span', { textContent: 'Monstres de chaque biome' }), el('span', { className: 'n', textContent: new Set([...parBiome.keys()].flatMap(fauneDe)).size }));
  const cocheFlore = el('input', { type: 'checkbox', checked: floreVisible });
  cocheFlore.onchange = () => montrerFlore(cocheFlore.checked);
  const ligneFlore = el('label', { className: 'ligne' }, cocheFlore, symbole({ metier: 'farmer', couleur: '#7fc7a0' }), el('span', { textContent: 'Ressources de chaque biome' }), el('span', { className: 'n', textContent: new Set(Object.values(window.RESSOURCES_BIOMES).flatMap((x) => Object.values(x).flat())).size }));
  $('liste').replaceChildren(...groupes.flatMap(([titre, rs]) => {
    if (!rs.length) return [];
    return el('fieldset', {}, el('legend', { textContent: titre }), ...rs.map((r) => {
      const c = el('input', { type: 'checkbox', checked: !masquees.has(r.code) });
      c.onchange = () => { c.checked ? masquees.delete(r.code) : masquees.add(r.code); majReperes(); };
      return el('label', { className: 'ligne' }, c, symbole(r), el('span', { textContent: r.nom }), el('span', { className: 'n', textContent: r.n }));
    }), ...(titre === 'Lieux' ? [ligneFaune, ligneFlore] : []));
  }));
  const n = local.ajouts.length + Object.keys(local.epuises).length + local.zaaps.length + local.villages.length + local.pnj.length;
  $('exporter').hidden = !AVEC_FILE;
  $('attente').textContent = n && AVEC_FILE ? `${n} modification${n > 1 ? 's' : ''} à publier : exporte le fichier et remplace data/gisements.js.` : '';
}
function majMonstres() {
  const ids = [...new Set([...Object.keys(window.MONSTRES_RARES), ...Object.keys(local.monstres).filter(estRare)])];
  $('monstres-n').textContent = `(${ids.filter((id) => local.battus[id]).length}/${ids.length} battus)`;
  $('monstres-liste').replaceChildren(...ids.map((id) => {
    const nom = nomMonstre(id), v = local.monstres[id], cell = v && cellById.get(v.cell);
    const c = el('input', { type: 'checkbox', checked: !!local.battus[id] });
    c.setAttribute('aria-label', `${nom} battu`);
    c.onchange = () => { if (c.checked) local.battus[id] = maintenant(); else delete local.battus[id]; enregistrer(''); };
    const note = cell ? `${coord(cell)} · ${ilYA(v.vu).replace('Vu ', '')}` : 'pas encore vu';
    const b = el('button', { type: 'button', className: local.battus[id] ? 'battu' : '', disabled: !cell }, `★ ${nom}`, el('small', { textContent: note }));
    b.onclick = () => { if (mobile()) $('monstres').open = false; allerA(...cell.c); choisir(cell); };
    return el('li', {}, c, b);
  }));
}
// Maps les plus farmées : combien de groupes y ont été battus, sans doute par tous les joueurs, depuis que le jeu compte.
const TEINTES_FARM = ['#ffffff', '#ffc53d', '#ef8a62', '#c62f2f'], NOMS_FARM = ['aucun', '1 à 5', '6 à 15', '16 et plus'];
let farmVisible = false, couleursFarm = [];
const direGroupes = (n) => `${n} groupe${n > 1 ? 's' : ''}`;
function majFarm() {
  const l = GroupesCalcul.classer(local.groupes), battues = l.filter((x) => x.n), vierges = l.length - battues.length;
  couleursFarm = TEINTES_FARM.map((c) => [new Path2D(), `${c}d9`]);
  for (const x of l) couleursFarm[GroupesCalcul.palier(x.n)][0].addPath(cellById.get(x.cell).path);
  $('farm-n').textContent = l.length ? `(${l.length} map${l.length > 1 ? 's' : ''} lue${l.length > 1 ? 's' : ''})` : '';
  $('farm-vide').hidden = l.length > 0; $('farm-plein').hidden = !l.length;
  $('farm-vierges').textContent = vierges ? `${vierges} map${vierges > 1 ? 's' : ''} où aucun groupe n’a encore été battu, en blanc sur la carte.` : '';
  $('farm-liste').replaceChildren(...battues.slice(0, 10).map((x) => {
    const c = cellById.get(x.cell), b = el('button', { type: 'button' }, el('span', {}, coord(c), el('small', { textContent: biome(c) })), el('small', { className: 'n', textContent: direGroupes(x.n) }));
    b.onclick = () => { if (mobile()) $('farm').open = false; allerA(...c.c); choisir(c); };
    return el('li', {}, b);
  }));
}
$('voir-farm').onchange = (e) => { farmVisible = e.target.checked; demander(); };
$('farm-legende').replaceChildren(...TEINTES_FARM.map((c, i) => { const p = el('i', { className: 'pastille' }); p.style.background = c; return el('span', {}, p, NOMS_FARM[i]); }));
function detailFarm(cell) {
  const f = local.groupes[cell];
  if (!f) return null;
  const n = GroupesCalcul.total(f), quand = ilYA(f.vu).replace('Vu', 'lu');
  return el('p', { className: 'farm' }, n ? `${direGroupes(n)} de monstres battu${n > 1 ? 's' : ''} ici` : 'Aucun groupe de monstres battu ici pour l’instant', el('small', { textContent: [quand, f.avant ? `compteur reparti de plus bas, il était à ${f.avant.n}` : ''].filter(Boolean).join(' · ') }));
}
function majChasse() {
  const trouves = new Map(zaaps().map((z) => [cellById.get(z.cell).b, z]));
  const biomes = [...parBiome.keys()].sort((a, b) => trouves.has(b) - trouves.has(a) || nomZaap(a).localeCompare(nomZaap(b), 'fr'));
  $('chasse-n').textContent = `(${trouves.size}/${biomes.length})`;
  $('chasse-liste').replaceChildren(...biomes.map((b) => {
    const z = trouves.get(b), nom = nomZaap(b);
    const note = z ? coord(cellById.get(z.cell)) + (z.code ? '' : ', à éveiller') : nom === nomBiome(b) ? '' : nomBiome(b);
    const bouton = el('button', { type: 'button', className: z ? 'trouve' : '', title: z ? 'Voir ce zaap' : 'Voir où chercher' }, `${z ? '✓ ' : ''}${nom}`, el('small', { textContent: note }));
    bouton.onclick = () => {
      if (mobile()) $('chasse').open = false;
      if (z) { const c = cellById.get(z.cell); allerA(...c.c); choisir(c); } else viserBiome(b);
    };
    return el('li', {}, bouton);
  }));
}
/* ---------- Monstres par zone ---------- */
// local.faune : { biome: { monstre: [niveau min, niveau max] } }, d'après les groupes réellement croisés.
let fauneVisible = true, groupesFaune = [];
try { fauneVisible = localStorage.getItem('carte-moka-faune') !== 'non'; } catch { /* visible par défaut */ }
// Ressources de chaque biome : montrées d'office à qui n'a aucun gisement sur sa carte, sinon les gisements suffisent.
let floreVisible = !gisements().length;
try { const v = localStorage.getItem('carte-moka-flore'); if (v) floreVisible = v === 'oui'; } catch { /* réglage par défaut */ }
const nomFaune = (id) => window.MONSTRES[id] || nomMonstre(id);
const fauneDe = (b) => [...new Set([...(window.FAUNE[b] || window.FAUNE_PAR_DEFAUT), ...(b === window.BIOME_BERGER ? ['pasture_shepherd'] : []), ...Object.keys(local.faune[b] || {}).filter((id) => id in window.MONSTRES)])];
const biomesDe = (id) => [...parBiome.keys()].filter((b) => fauneDe(b).includes(id));
function noterFaune(b, monstres) {
  const f = local.faune[b] ||= {}, avant = JSON.stringify(f);
  for (const m of monstres) {
    if (!(m?.id in window.MONSTRES) || !Number.isFinite(m.min) || !Number.isFinite(m.max)) continue;
    const n = f[m.id];
    f[m.id] = n ? [Math.min(n[0], m.min), Math.max(n[1], m.max)] : [m.min, m.max];
  }
  if (JSON.stringify(f) !== avant) construireFaune();
}
function niveauxDe(id, biomes) {
  const l = biomes.map((b) => local.faune[b]?.[id]).filter(Boolean);
  return l.length ? niveaux({ min: Math.min(...l.map((n) => n[0])), max: Math.max(...l.map((n) => n[1])) }) : '';
}
function portrait(id) {
  const p = window.PORTRAITS[id];
  if (!p) return '';
  const img = el('img', { className: 'portrait', src: `https://mokaonline.com/assets/${p}`, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
  img.onerror = () => img.remove();
  return img;
}
// Case la plus centrale d'un biome : un simple barycentre pourrait tomber en mer.
function centreBiome(b) {
  const l = cells.filter((c) => c.b === b);
  return l.reduce((m, c) => { const s = l.reduce((t, o) => t + Math.hypot(o.c[0] - c.c[0], o.c[1] - c.c[1]), 0); return s < m.s ? { s, c: c.c } : m; }, { s: Infinity }).c;
}
const centres = new Map();
// Chaque bulle se met dans son biome, le plus près possible du centre, là où elle cache le moins de repères. Refait quand le zoom ou les repères changent.
let placees = null;
function placerFaune() {
  if (placees?.reperes === reperes && Math.abs(placees.k / vue.k - 1) < 0.08) return;
  placees = { k: vue.k, reperes };
  const t = Math.max(17, Math.min(30, 13 + vue.k * 3)), gene = reperes.map((p) => [p.cell.c[0] + p.dx, p.cell.c[1] + p.dy, t / 2, t / 2, p.lieu ? 12 : 2.5]); // un zaap ou un village compte bien plus qu'un gisement
  for (const g of groupesFaune) {
    g.el.classList.toggle('petit', vue.k < 1.1); // téléphone, vue du monde
    if (vue.k < 1.1 && g.seul) { g.c = centres.get(g.b); continue; } // couple commun : caché en CSS jusqu'au zoom
    const l = (g.el.offsetWidth || 90) / 2 + 3, h = (g.el.offsetHeight || 30) / 2 + 3, centre = centres.get(g.b);
    let mieux = null;
    // La bulle peut déborder d'une demi-largeur de son biome, un peu moins volontiers, quand tout y est déjà pris.
    for (const { c: o } of parCase.get(g.b) || []) for (const [ex, ey] of [[0, 0], [l, 0], [-l, 0], [0, h], [0, -h]]) {
      const c = [o[0] + ex / vue.k, o[1] + ey / vue.k];
      let note = Math.hypot(c[0] - centre[0], c[1] - centre[1]) * vue.k * 0.05 + (ex || ey ? 3 : 0);
      if (mieux && note >= mieux.note) continue; // déjà trop loin : inutile de compter ce qu'elle cacherait
      for (const [x, y, a, b, poids] of gene) if (Math.abs(x - c[0]) * vue.k < l + a && Math.abs(y - c[1]) * vue.k < h + b) note += poids;
      if (mieux && note >= mieux.note) continue;
      // Déborder sur la mer passe encore ; sur un autre biome, la bulle semblerait parler de lui.
      for (const fx of [-1, -0.5, 0, 0.5, 1]) for (const fy of [-1, 0, 1]) { const b = biomeEn(c[0] + fx * l / vue.k, c[1] + fy * h / vue.k); if (b !== g.b) note += b ? 1.6 : 0.4; }
      if (!mieux || note < mieux.note) mieux = { note, c };
    }
    g.c = mieux?.c || centre;
    gene.push([...g.c, l, h, 12]);
  }
}
const parCase = new Map(), rayons = new Map();
// Biome sous un point : le monde est peint une fois, une teinte par biome, puis relu pixel par pixel. Bien plus rapide que de tester chaque case.
let teintes = null;
function biomeEn(x, y) {
  if (!teintes) {
    const noms = [...parBiome.keys()], c = el('canvas', { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    noms.forEach((b, i) => { c.fillStyle = `rgb(${(i + 1) * 7},0,0)`; c.fill(parBiome.get(b)); });
    teintes = { noms, px: c.getImageData(0, 0, W, H).data };
  }
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const i = (y * W + x) * 4;
  return teintes.px[i + 3] < 128 ? null : teintes.noms[Math.round(teintes.px[i] / 7) - 1];
}
function ilot(c) {
  if (!rayons.has(c.b)) { const o = centreBiome(c.b), d = cells.filter((x) => x.b === c.b).map((x) => Math.hypot(x.c[0] - o[0], x.c[1] - o[1])).sort((a, b) => a - b); rayons.set(c.b, { o, max: d[Math.floor(d.length * 0.8)] }); }
  const { o, max } = rayons.get(c.b);
  return Math.hypot(c.c[0] - o[0], c.c[1] - o[1]) > max;
}
// Les îlots loin du reste de leur biome ne comptent pas : une bulle y semblerait parler d'autre chose.
for (const c of cells) if (!ilot(c)) (parCase.get(c.b) || parCase.set(c.b, []).get(c.b)).push(c);
function construireFaune() {
  $('voir-faune').checked = fauneVisible;
  $('faune').hidden = !fauneVisible && !floreVisible;
  // Un biome sans monstres à lui montre le couple commun. Les plus petits biomes se placent d'abord : ils ont le moins de choix.
  groupesFaune = [...parBiome.keys()].filter((b) => fauneVisible || (floreVisible && window.RESSOURCES_BIOMES[b])).sort((a, b) => parCase.get(a).length - parCase.get(b).length).map((b) => {
    if (!centres.has(b)) centres.set(b, centreBiome(b));
    const ids = fauneDe(b), noms = ids.map((id) => [nomFaune(id), niveauxDe(id, [b])].filter(Boolean).join(' '));
    const pousse = floreVisible ? FREQUENCES.flatMap(([f, titre]) => (window.RESSOURCES_BIOMES[b]?.[f] || []).map((code) => [code, titre])) : [], betes = fauneVisible, commun = betes && !window.FAUNE[b], seul = commun && !pousse.length;
    const dit = [betes && noms.join(', '), pousse.length && pousse.map(([code, titre]) => `${nomRessource(code)}${titre === 'Rare' ? ' (rare)' : ''}`).join(', ')].filter(Boolean).join('. ');
    const g = el('button', { type: 'button', className: `groupe${seul ? ' seul' : ''}`, title: `${nomBiome(b)} : ${dit}` }, ...(betes ? [el('span', { className: commun ? 'commun' : '' }, ...ids.map((id) => portrait(id) || nomFaune(id)))] : []), ...(pousse.length ? [el('span', { className: 'pousses' }, ...pousse.map(([code]) => symbole(ressource({ resource: code }))))] : []));
    g.setAttribute('aria-label', g.title);
    g.style.setProperty('--biome', (window.BIOMES[b] || ['', '#bbbbbb'])[1]);
    g.onclick = () => viserBiome(b);
    // Passer sur une bulle allume son biome.
    g.onpointerenter = () => { biomeSurvole = b; demander(); };
    g.onpointerleave = () => { biomeSurvole = null; demander(); };
    return { el: g, b, seul, c: centres.get(b) };
  });
  placees = biomeSurvole = null;
  $('faune').replaceChildren(...groupesFaune.map((g) => g.el));
  const especes = [...new Set([...parBiome.keys()].flatMap(fauneDe))].sort((a, b) => nomFaune(a).localeCompare(nomFaune(b), 'fr'));
  $('faune-liste').replaceChildren(...especes.map((id) => {
    const biomes = biomesDe(id), ou = window.MONSTRES_DONJON[id]?.ailleurs ? `${biomes.map(nomBiome).join(', ')}, quête d’Odette` : biomes.length > 2 ? `${biomes.length} biomes` : biomes.map(nomBiome).join(', ');
    const b = el('button', { type: 'button' }, portrait(id), el('span', {}, nomFaune(id), el('small', { textContent: [ou, niveauxDe(id, biomes)].filter(Boolean).join(' · ') })));
    b.onclick = () => { if (mobile()) $('zones-monstres').open = false; viserMonstre(id); };
    return el('li', {}, b);
  }));
  demander();
}
function viserMonstre(id) {
  const biomes = biomesDe(id), n = niveauxDe(id, biomes);
  montrerZone(cells.filter((c) => biomes.includes(c.b)).map((c) => c.id), nomFaune(id), biomes.length > 1 ? `la zone de ${nomFaune(id)}` : nomBiome(biomes[0]), true,
    `${biomes.length > 4 ? `${biomes.length} biomes` : biomes.map(nomBiome).join(', ')}${n ? ` · ${n} croisés` : ' · niveaux pas encore vus'}`);
}
$('voir-faune').onchange = (e) => montrerFaune(e.target.checked);
function montrerFlore(oui) {
  floreVisible = oui;
  try { localStorage.setItem('carte-moka-flore', oui ? 'oui' : 'non'); } catch { /* réglage non retenu */ }
  construireFaune(); majListe();
}
function montrerFaune(oui) {
  fauneVisible = oui;
  try { localStorage.setItem('carte-moka-faune', fauneVisible ? 'oui' : 'non'); } catch { /* réglage non retenu */ }
  construireFaune(); majListe();
}

/* ---------- Ressources par zone ---------- */
const FREQUENCES = [['common', 'Commun', '#2f9e5b'], ['uncommon', 'Peu commun', '#ffc53d'], ['rare', 'Rare', '#d9480f']];
const nomRessource = (code) => ressource({ resource: code }).nom;
function biomesRessource(code) { // [[fréquence, [biomes]]], du plus au moins fréquent
  return FREQUENCES.map((f) => [f, Object.keys(window.RESSOURCES_BIOMES).filter((b) => window.RESSOURCES_BIOMES[b][f[0]]?.includes(code))]).filter(([, l]) => l.length);
}
function ressourcesDuBiome(b) {
  const l = FREQUENCES.flatMap(([f, titre]) => (window.RESSOURCES_BIOMES[b]?.[f] || []).map((code) => [code, titre]));
  if (!l.length) return el('p', { textContent: 'Biome sans gisement habituel.' });
  return el('div', { className: 'faune-ici' }, ...l.map(([code, titre]) => el('span', { title: titre }, symbole(ressource({ resource: code })), `${nomRessource(code)}${titre === 'Rare' ? ' (rare)' : ''}`)));
}
function viserRessource(code) {
  const groupes = biomesRessource(code), connus = gisements().filter((s) => s.resource === code).length;
  if (!groupes.length) return false;
  const cases = (biomes) => cells.filter((c) => biomes.includes(c.b));
  const detail = el('div', { className: 'raretes' }, ...groupes.map(([[, titre, couleur], biomes]) => {
    const p = el('i', { className: 'pastille' });
    p.style.background = couleur;
    return el('div', {}, p, `${titre} : ${biomes.map(nomBiome).join(', ')}`);
  }), el('div', { textContent: connus ? `${connus} gisement${connus > 1 ? 's' : ''} déjà sur ta carte` : 'Aucun gisement encore sur ta carte' }));
  // « M'y guider » vise les biomes où elle est la plus fréquente.
  montrerZone(cases(groupes.flatMap(([, l]) => l)).map((c) => c.id), nomRessource(code), `zone à ${nomRessource(code)}`, true, detail, cases(groupes[0][1]).map((c) => c.id));
  nuances = groupes.map(([[, , couleur], biomes]) => { const p = new Path2D(); cases(biomes).forEach((c) => p.addPath(c.path)); return [p, `${couleur}b0`]; });
  masquees.delete(code);
  majListe(); majReperes();
  return true;
}
function construireFlore() {
  const codes = [...new Set(Object.values(window.RESSOURCES_BIOMES).flatMap((b) => Object.values(b).flat()))].sort((a, b) => nomRessource(a).localeCompare(nomRessource(b), 'fr'));
  $('flore-liste').replaceChildren(...codes.map((code) => {
    const [[, titre], biomes] = biomesRessource(code)[0];
    const b = el('button', { type: 'button' }, symbole(ressource({ resource: code })), el('span', {}, nomRessource(code), el('small', { textContent: `${titre} : ${biomes.length > 2 ? `${biomes.length} biomes` : biomes.map(nomBiome).join(', ')}` })));
    b.onclick = () => { if (mobile()) $('zones-ressources').open = false; viserRessource(code); };
    return el('li', {}, b);
  }));
}

/* ---------- Caravanes (demande l'extension) ---------- */
let caravanes = [];
// Où en est la caravane : dernière case atteinte et point entre deux cases, d'après l'heure de départ et la durée de chaque étape.
function positionCaravane(c) {
  let i = Math.min(c.index, c.route.length - 1);
  const fige = c.etat !== 'travelling';
  let reste = Math.max(0, ((fige ? Date.parse(c.pause) || Date.parse(c.depuis) : Date.now()) - Date.parse(c.depuis)) / 1000);
  while (!fige && i < c.route.length - 1 && reste >= (c.durees[i] || 0)) reste -= c.durees[i++] || 0;
  const a = cellById.get(c.route[i]).c, b = cellById.get(c.route[Math.min(i + 1, c.route.length - 1)]).c;
  const f = i < c.route.length - 1 && c.durees[i] ? Math.min(1, reste / c.durees[i]) : 0;
  return { i, xy: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] };
}
const nomObjet = (code) => window.OBJETS[code] || window.RESSOURCES[code]?.nom || nomDepuisCle(code);
const titreCaravane = (c) => `${nomObjet(c.objet)}${c.nb > 1 ? ` ×${c.nb}` : ''}`;
function etatCaravane(c) {
  if (c.etat === 'ambushed') return 'Attaquée !';
  if (c.etat === 'delivered') return 'Livrée';
  if (c.etat === 'plundered') return 'Pillée';
  if (c.etat !== 'travelling') return 'En préparation';
  const ms = Date.parse(c.arrivee) - Date.now(), min = Math.ceil(ms / 6e4);
  if (!(ms > 0)) return 'Arrivée imminente';
  return `Arrive à ${heure(c.arrivee)}, dans ${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`}`;
}
function detailCaravane(c) {
  return `${c.achat ? 'Achat' : 'Vente'}${c.avec ? (c.achat ? `, envoyé par ${c.avec}` : `, pour ${c.avec}`) : ''} · map ${positionCaravane(c).i + 1}/${c.route.length}`;
}
function voirCaravane(c) {
  const pts = c.route.map((id) => cellById.get(id).c), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  cadrer(Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12, 9);
}
function majCaravanes() {
  $('convois').hidden = !caravanes.length;
  $('convois-n').textContent = `(${caravanes.length})`;
  for (const c of caravanes) {
    c.nom.textContent = titreCaravane(c);
    c.info.textContent = etatCaravane(c);
    c.plus.textContent = detailCaravane(c);
    c.el.title = `${titreCaravane(c)} · ${etatCaravane(c)}`;
    c.el.setAttribute('aria-label', `Caravane : ${c.el.title}`);
    c.el.classList.toggle('attaquee', c.etat === 'ambushed');
  }
  demander();
}
function chariot() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', 'M3 13C3 6 7 3 12 3s9 3 9 10zM1 14.500h22v2.500h-2.300a3.500 3.500 0 1 1-6.400 0H9.700a3.500 3.500 0 1 1-6.400 0H1z');
  svg.append(p);
  return svg;
}
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-caravanes' || !Array.isArray(e.data.liste)) return;
  const avant = caravanes;
  caravanes = e.data.liste.filter((c) => Array.isArray(c?.route) && c.route.length && c.route.every((id) => cellById.has(id)) && Array.isArray(c.durees) && Number.isInteger(c.index) && c.index >= 0 && Date.parse(c.depuis)).map((c) => {
    const el1 = el('button', { type: 'button', className: 'caravane' }, chariot());
    const nom = el('span'), info = el('small'), plus = el('small'), x = { ...c, el: el1, nom, info, plus };
    el1.onclick = () => voirCaravane(x);
    return x;
  });
  $('caravanes').replaceChildren(...caravanes.map((c) => c.el));
  $('convois-liste').replaceChildren(...caravanes.map((c) => {
    const b = el('button', { type: 'button', title: 'Voir le trajet' }, c.nom, c.info, c.plus);
    b.onclick = () => voirCaravane(c);
    return el('li', {}, b);
  }));
  for (const a of avant) {
    const c = caravanes.find((x) => x.id === a.id);
    if (c?.etat === 'ambushed' && a.etat !== 'ambushed') toast(`Ta caravane est attaquée : ${titreCaravane(a)}`);
    else if (!c && Date.parse(a.arrivee) < Date.now() + 12e4) toast(`Caravane arrivée : ${titreCaravane(a)}`);
  }
  majCaravanes();
});
setInterval(() => { if (caravanes.length) majCaravanes(); }, 5000);

/* ---------- GPS (demande l'extension) ---------- */
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-position') return;
  moi = cellById.get(e.data.id) || null;
  $('moi').hidden = $('ou-suis-je').hidden = !moi;
  if (moi) $('moi').title = coord(moi);
  demander();
});
$('reprendre').onclick = () => { window.postMessage({ type: 'moka-guider', reprendre: true }, location.origin); verifierGps('Scan repris. La suite se passe dans le jeu'); };
$('oublier').onclick = () => window.postMessage({ type: 'moka-guider', oublier: true }, location.origin);
$('ou-suis-je').onclick = () => { if (moi) allerA(...moi.c); };
// Après un ↻ de l'extension, une page non rechargée lui parle dans le vide. Vérifier que l'ordre arrive, puis que le jeu calcule.
let attenteGps = 0;
function verifierGps(texteOk, dejaSurPlace = false) {
  const essai = ++attenteGps;
  let recu = false;
  const suivi = (e) => { if (e.source === window && e.origin === location.origin && e.data?.type === 'moka-trajet') recu = true; };
  addEventListener('message', suivi);
  toast(texteOk);
  setTimeout(() => {
    removeEventListener('message', suivi);
    if (essai === attenteGps && !recu) { attenteGps++; toast('L’extension ne répond pas. Recharge cette page, puis réessaie.'); }
  }, 1500);
  setTimeout(() => {
    if (essai === attenteGps && !trajet && !dejaSurPlace) toast('Le jeu ne répond pas. Ouvre-le sur l’exploration, ou recharge-le s’il est déjà ouvert.');
  }, 7000);
}
function boutonGuider(ids, nom, mode = 'aller') {
  const b = el('button', { type: 'button', className: mode === 'scan' || ids.length === 1 ? 'principal' : '', textContent: mode === 'scan' ? 'Scanner la zone' : 'M’y guider' });
  b.onclick = () => {
    if (modeBiome) choisirBiome(false);
    window.postMessage({ type: 'moka-guider', dest: { cells: ids, nom, mode } }, location.origin);
    verifierGps(`${mode === 'scan' ? 'Scan' : 'Guidage'} envoyé : ${nom}. La suite se passe dans le jeu`, !!moi && ids.includes(moi.id));
  };
  return b;
}
$('gps').querySelector('button').onclick = () => { attenteGps++; window.postMessage({ type: 'moka-guider', dest: null }, location.origin); };
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-trajet') return;
  const v = e.data.trajet, a = e.data.arrete, premier = !gpsPret;
  $('arrete').hidden = !a || !!v;
  if (a) $('arrete').querySelector('span').textContent = `Scan arrêté, ${a.nom} : ${a.faites}/${a.total} maps`;
  gpsPret = true; document.querySelector('.zones').hidden = false; // l'extension répond : le scan a un sens
 
  trajet = Array.isArray(v?.etapes) ? v : null;
  $('gps').hidden = !trajet;
  const s = trajet?.scan, debutScan = !avancee;
  avancee = Array.isArray(s?.vues) && Array.isArray(s.aFaire) && Array.isArray(s.parcours)
    ? { vues: parIndices(s.vues), aFaire: parIndices(s.aFaire), parcours: s.parcours.map((i) => cells[i]).filter(Boolean) } : null;
  if (avancee && debutScan) zoneVisee = null; // les couleurs du scan remplacent la mise en avant, sans gêner une sélection suivante
  $('legende').hidden = !avancee;
  if (trajet) {
    const n = trajet.etapes.length - 1;
    $('gps').querySelector('span').textContent = trajet.scan
      ? `Scan, ${trajet.nom} : ${trajet.scan.faites}/${trajet.scan.total} maps`
      : `Vers ${trajet.nom} : encore ${n} map${n > 1 ? 's' : ''}`;
    if (trajet.pause) $('gps').querySelector('span').textContent += '. En pause : affiche l’onglet du jeu.';
  }
  if (premier && choisie) majFiche();
  demander();
});
// 4 s par map, mesuré en jeu le 22/12/2026.
const dureeScan = (n) => (n < 900 ? `${Math.max(1, Math.round(n / 15))} min` : `${Math.round(n / 900)} h`);
// Met une zone en avant et propose de la scanner.
function montrerZone(ids, titre, nom, cadre = true, detail = '', idsGuide = ids) {
  const liste = ids.map((id) => cellById.get(id)), xs = liste.map((c) => c.c[0]), ys = liste.map((c) => c.c[1]);
  choisir(null);
  zoneVisee = new Path2D();
  liste.forEach((c) => zoneVisee.addPath(c.path));
  const fermer = el('button', { type: 'button', className: 'fermer', textContent: 'Fermer' });
  fermer.onclick = () => { if (modeBiome) choisirBiome(false); choisir(null); };
  const n = `${ids.length} map${ids.length > 1 ? 's' : ''}`;
  $('fiche').replaceChildren(fermer, el('h2', { textContent: titre }), ...(detail ? [detail instanceof Node ? detail : el('p', { textContent: detail })] : []),
    el('p', { textContent: gpsPret ? `${n}, environ ${dureeScan(ids.length)} de scan` : `${n}. Installe l’extension pour la scanner.` }),
    el('div', { className: 'bas' }, ...(gpsPret ? [boutonGuider(ids, nom, 'scan'), boutonGuider(idsGuide, nom)] : [])));
  $('fiche').hidden = false;
  if (cadre) cadrer(Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12, 9);
  demander();
}
function viserBiome(b) {
  montrerZone(cells.filter((c) => c.b === b).map((c) => c.id), nomBiome(b), nomBiome(b), true, ressourcesDuBiome(b));
}

/* ---------- Sélection d'une zone au rectangle ---------- */
let selection = null; // null, ou { de, a } en pixels une fois le tracé commencé
function choisirZone(actif) {
  if (actif && modeBiome) choisirBiome(false);
  selection = actif ? {} : null;
  zone.classList.toggle('selection', actif);
  $('selection').setAttribute('aria-pressed', actif);
  $('selection').textContent = actif ? 'Annuler' : 'Un rectangle';
  if (actif) { choisir(null); if (mobile()) $('filtres').open = false; toast('Trace un rectangle sur la carte'); }
  demander();
}
function finirZone() {
  const { de, a } = selection;
  choisirZone(false);
  const [x1, x2] = [de[0], a[0]].sort((m, n) => m - n).map((x) => (x - vue.x) / vue.k);
  const [y1, y2] = [de[1], a[1]].sort((m, n) => m - n).map((y) => (y - vue.y) / vue.k);
  const ids = cells.filter(({ c }) => c[0] >= x1 && c[0] <= x2 && c[1] >= y1 && c[1] <= y2).map((c) => c.id);
  if (!ids.length) { toast('Aucune map dans ce rectangle. Trace-le plus grand.'); return; }
  const milieu = `${Math.round((x1 + x2) / 2)}, ${Math.round((y1 + y2) / 2)}`;
  montrerZone(ids, 'Zone choisie', `Zone autour de ${milieu}`, false);
}
$('selection').onclick = () => choisirZone(!selection);
// Biomes entiers : on les survole, un clic sur n'importe laquelle de leurs maps les ajoute ou les enlève.
let modeBiome = false;
const biomesChoisis = new Set();
function basculerBiome(b) {
  if (!biomesChoisis.delete(b)) biomesChoisis.add(b);
  const noms = [...biomesChoisis].map(nomBiome), un = noms.length === 1;
  if (!noms.length) { choisir(null); return; }
  montrerZone(cells.filter((c) => biomesChoisis.has(c.b)).map((c) => c.id), un ? noms[0] : `${noms.length} biomes`, noms.join(' + ').length <= 60 ? noms.join(' + ') : `${noms.length} biomes`, false, un ? 'Clique sur un autre biome pour l’ajouter' : noms.join(', '));
}
function choisirBiome(actif) {
  if (actif && selection) choisirZone(false);
  modeBiome = actif;
  biomesChoisis.clear();
  zone.classList.toggle('selection', actif);
  $('choix-biome').setAttribute('aria-pressed', actif);
  $('choix-biome').textContent = actif ? 'Terminer' : 'Des biomes';
  if (actif) { choisir(null); if (mobile()) $('filtres').open = false; toast('Clique sur chaque biome à scanner'); }
  demander();
}
$('choix-biome').onclick = () => choisirBiome(!modeBiome);
$('tout-scanner').onclick = () => { if (selection) choisirZone(false); if (modeBiome) choisirBiome(false); if (mobile()) $('filtres').open = false; montrerZone(cells.map((c) => c.id), 'Monde entier', 'Monde entier'); };
function toutMaj() { majListe(); majReperes(); if (choisie) majFiche(); }
$('tout').onclick = () => { masquees.clear(); montrerFlore(true); montrerFaune(true); majListe(); majReperes(); };
$('rien').onclick = () => { LIEUX.forEach((l) => masquees.add(l.code)); catalogue().forEach((r) => masquees.add(r.code)); montrerFlore(false); montrerFaune(false); majListe(); majReperes(); };

/* ---------- Fiche d'une cellule ---------- */
const coord = (c) => `${Math.round(c.c[0])}, ${Math.round(c.c[1])}`;
const biome = (c) => nomBiome(c.b);
function choisir(cell) {
  zoneVisee = nuances = null;
  choisie = cell;
  history.replaceState(null, '', cell ? `#${coord(cell).replace(' ', '')}` : location.pathname + location.search);
  $('fiche').hidden = !cell;
  if (cell) majFiche();
  demander();
}
function majFiche() {
  const ici = gisements().filter((s) => s.cell === choisie.id);
  const fermer = el('button', { type: 'button', className: 'fermer', textContent: 'Fermer' });
  fermer.onclick = () => choisir(null);
  const contenu = [fermer, el('h2', { textContent: coord(choisie) }), el('p', { textContent: biome(choisie) })];
  const lieux = LIEUX.flatMap((l) => l.liste().filter((x) => x.cell === choisie.id).map((x) => [l, x]));
  if (lieux.length) {
    contenu.push(el('ul', {}, ...lieux.map(([l, x]) => el('li', {}, symbole(l), el('span', {}, l.nomDe?.(x) || x.nom || l.nom, el('small', { textContent: l.detail(x) }))))));
  }
  if (ici.length) {
    contenu.push(el('ul', {}, ...ici.map((s) => {
      const r = ressource(s), detail = [s.reste != null ? `${s.reste} restant${s.reste > 1 ? 's' : ''}` : '', s.vu ? ilYA(s.vu) : ''].filter(Boolean).join(' · '), li = el('li', {}, symbole(r), el('span', {}, r.nom, el('small', { textContent: detail })));
      if (editable) {
        const b = el('button', { type: 'button', textContent: 'Épuisé' });
        b.setAttribute('aria-label', `Marquer comme épuisé : ${r.nom}`);
        b.onclick = () => epuiser(s);
        li.append(b);
      }
      return li;
    })));
  } else contenu.push(el('p', { textContent: 'Aucun gisement connu ici.' }));
  contenu.push(ressourcesDuBiome(choisie.b));
  const battus = detailFarm(choisie.id);
  if (battus) contenu.push(battus);
  contenu.push(el('div', { className: 'faune-ici' }, ...fauneDe(choisie.b).map((id) => el('span', {}, portrait(id), nomFaune(id)))));
  const bas = el('div', { className: 'bas' });
  if (gpsPret) bas.append(boutonGuider([choisie.id], coord(choisie)));
  if (editable) {
    const a = el('button', { type: 'button', className: 'principal', textContent: 'Ajouter un gisement' });
    a.onclick = () => ouvrirAjout();
    bas.append(a);
  }
  const lien = el('button', { type: 'button', textContent: 'Copier le lien' });
  lien.onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Lien copié'); }
    catch { toast('Copie impossible. Le lien est dans la barre d’adresse.'); }
  };
  bas.append(lien);
  $('fiche').replaceChildren(...contenu, bas);
}

/* ---------- Édition ---------- */
let minuteur;
function toast(texte, annuler) {
  clearTimeout(minuteur);
  $('toast').replaceChildren(el('span', { textContent: texte }));
  if (annuler) {
    const b = el('button', { type: 'button', textContent: 'Annuler' });
    b.onclick = () => { annuler(); $('toast').hidden = true; };
    $('toast').append(b);
  }
  $('toast').hidden = false;
  minuteur = setTimeout(() => { $('toast').hidden = true; }, 6000);
}
function enregistrer(texte, annuler) {
  const ok = sauver();
  toutMaj();
  if (!ok || texte) toast(ok ? texte : 'Le navigateur bloque l’enregistrement. Exporte les gisements avant de fermer la page.', annuler);
}
function epuiser(s) {
  const avant = { ajouts: local.ajouts, date: local.epuises[s.id] };
  local.ajouts = local.ajouts.filter((a) => a.id !== s.id);
  local.epuises[s.id] = maintenant();
  enregistrer(`${ressource(s).nom} épuisé, retiré de la carte`, () => {
    if (!local.ajouts.some((a) => a.id === s.id)) local.ajouts = [...local.ajouts, ...avant.ajouts.filter((a) => a.id === s.id)];
    if (avant.date) local.epuises[s.id] = avant.date; else delete local.epuises[s.id];
    sauver(); toutMaj();
  });
}
function ouvrirAjout() {
  $('ou').value = choisie ? coord(choisie) : '';
  $('res').replaceChildren(...catalogue().map((r) => new Option(r.nom, r.code)), new Option('Autre ressource…', ''));
  $('metier').replaceChildren(...Object.entries(window.METIERS).map(([k, v]) => new Option(v, k)));
  $('nom').value = ''; $('err-ajout').textContent = ''; $('nouvelle').hidden = true;
  $('dlg-ajout').showModal();
  (choisie ? $('res') : $('ou')).focus();
}
const simplifier = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
$('res').onchange = () => { $('nouvelle').hidden = $('res').value !== ''; };
$('form-ajout').onsubmit = (e) => {
  e.preventDefault();
  const xy = lireCoord($('ou').value), cell = xy && celluleEn(...xy);
  if (!cell) { $('err-ajout').textContent = xy ? 'Ces coordonnées sont en mer ou hors de la carte.' : 'Écris les coordonnées sous la forme 145, 222.'; return; }
  const cat = catalogue();
  let r = cat.find((x) => x.code === $('res').value);
  if (!r) {
    const nom = $('nom').value.trim();
    if (!nom) { $('err-ajout').textContent = 'Indique le nom de la ressource.'; return; }
    r = cat.find((x) => simplifier(x.nom) === simplifier(nom))
      || { code: `perso_${simplifier(nom).replace(/[^\p{L}\p{N}]+/gu, '_')}`, nom, metier: $('metier').value };
  }
  if (gisements().some((s) => s.cell === cell.id && s.resource === r.code)) {
    $('err-ajout').textContent = `${r.nom} est déjà noté sur cette map.`; return;
  }
  const vu = maintenant();
  const s = { id: `manuel-${cell.n}-${r.code}-${Date.parse(vu)}`, cell: cell.id, resource: r.code, vu };
  if (!window.RESSOURCES[r.code]) Object.assign(s, { nom: r.nom, metier: r.metier });
  local.ajouts.push(s);
  masquees.delete(r.code);
  $('dlg-ajout').close();
  if (cell !== choisie) { allerA(...cell.c); choisir(cell); }
  enregistrer(`${r.nom} ajouté`);
};

const CATEGORIES = { mineral: 'mining', stone: 'mining', ore: 'mining', wood: 'logging', log: 'logging', timber: 'logging', plant: 'farmer', crop: 'farmer', herb: 'farmer', flower: 'farmer' };
function nomDepuisCle(cle) {
  const bout = String(cle || '').split('.').pop();
  return bout ? bout.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()) : '';
}
function importer(texte) {
  let d;
  try { d = JSON.parse(texte); } catch { throw new Error('Ce texte est incomplet. Copie toute la page obtenue depuis le jeu.'); }
  if (Array.isArray(d?.sites) && typeof d.cellId === 'string') return { mode: 'cellule', ...importerCellule(d) };
  if (Array.isArray(d?.known)) return { mode: 'zaaps', ...importerZaaps(d) };
  if (Array.isArray(d?.missions)) return { mode: 'recoltes', ...importerRecoltes(d) };
  throw new Error('Contenu non reconnu. Vérifie que tu es connecté au jeu, puis recopie toute la page.');
}
// Relevé d'une cellule : gisements présents, quantités restantes, et disparus retirés.
function importerCellule(d) {
  const cell = cellById.get(d.cellId);
  if (!cell) throw new Error('Cette map n’est pas sur la carte.');
  const vu = d.serverTime && !Number.isNaN(Date.parse(d.serverTime)) ? new Date(d.serverTime).toISOString() : maintenant();
  const avant = gisements().filter((s) => s.cell === cell.id);
  const presents = new Set(), remplaces = new Set();
  let nouveaux = 0, maj = 0;
  const ajoutes = [], retires = [];
  for (const site of d.sites) {
    if (typeof site?.siteId !== 'string' || typeof site.resourceType !== 'string') continue;
    presents.add(site.siteId);
    const s = { id: site.siteId, cell: cell.id, resource: site.resourceType, vu };
    if (Number.isFinite(site.physicalRemaining)) s.reste = site.physicalRemaining;
    if (!window.RESSOURCES[s.resource]) { s.nom = nomDepuisCle(site.nameKey); s.metier = CATEGORIES[site.category] || 'other'; }
    delete local.epuises[site.siteId]; // présent physiquement : plus épuisé
    const base = `manuel-${cell.n}-${s.resource}`;
    const manuel = avant.find((x) => x.id === base || x.id.startsWith(`${base}-`));
    if (manuel) {
      remplaces.add(manuel.id);
      local.ajouts = local.ajouts.filter((x) => x.id !== manuel.id);
      if (publies.has(manuel.id)) delete local.epuises[manuel.id];
    }
    if (avant.some((x) => x.id === site.siteId)) maj++; else if (!manuel) { nouveaux++; ajoutes.push(ressource(s).nom); }
    local.ajouts = local.ajouts.filter((x) => x.id !== s.id);
    local.ajouts.push(s);
  }
  let vides = 0;
  for (const s of avant) {
    if (presents.has(s.id) || remplaces.has(s.id)) continue;
    local.ajouts = local.ajouts.filter((x) => x.id !== s.id);
    local.epuises[s.id] = vu;
    retires.push(ressource(s).nom);
    vides++;
  }
  return { cell, nouveaux, maj, vides, ajoutes, retires };
}
function importerZaaps(d) {
  let nouveaux = 0, inconnus = 0;
  const noms = [];
  const lus = d.known.map((z) => ({ cell: z?.cellId, code: z?.code }));
  // Le zaap de la cellule actuelle est signalé même s'il n'est pas encore découvert.
  if (d.local?.cellId && !lus.some((z) => z.cell === d.local.cellId)) lus.push({ cell: d.local.cellId });
  for (const { cell, code } of lus) {
    if (typeof cell !== 'string') continue;
    if (!cellById.has(cell)) { inconnus++; continue; }
    const connu = zaaps().find((z) => z.cell === cell);
    if (connu && (connu.code || typeof code !== 'string')) continue;
    if (!connu) { nouveaux++; noms.push(`Zaap ${nomDuZaap({ cell })}`); }
    local.zaaps = local.zaaps.filter((z) => z.cell !== cell);
    local.zaaps.push(typeof code === 'string' ? { cell, code } : { cell });
  }
  return { nouveaux, inconnus, noms };
}
function importerRecoltes(d) {
  // Une seule entrée par gisement, avec la date de la dernière récolte.
  const vus = new Map();
  let inconnus = 0, vides = 0, nouveaux = 0;
  for (const m of d.missions) {
    if (typeof m?.siteId !== 'string' || typeof m.resourceType !== 'string') continue;
    if (!cellById.has(m.siteCellId)) { inconnus++; continue; }
    const t = Date.parse(m.workStartedAt || m.dispatchedAt), vu = t ? new Date(t).toISOString() : '';
    if (!vus.has(m.siteId) || vu > vus.get(m.siteId).vu) vus.set(m.siteId, { m, vu });
  }
  const dejaLa = new Map(gisements().map((s) => [s.id, s]));
  for (const { m, vu } of vus.values()) {
    const connu = dejaLa.get(m.siteId);
    if (connu && (connu.vu || '') >= vu) continue;
    const s = { id: m.siteId, cell: m.siteCellId, resource: m.resourceType, vu };
    if (!window.RESSOURCES[s.resource]) s.metier = String(m.professionCode || 'other');
    // Même gisement noté à la main : s'il a été marqué vide après cette récolte, il l'est toujours.
    const base = `manuel-${cellById.get(s.cell).n}-${s.resource}`;
    const memeLieu = (id) => id === base || id.startsWith(`${base}-`);
    const videApres = Object.keys({ ...EPUISES, ...local.epuises }).some((id) => memeLieu(id) && epuiseLe(id) > vu);
    if (!actif(s) || (!connu && videApres)) { vides++; continue; }
    const manuel = gisements().find((x) => memeLieu(x.id));
    if (manuel) {
      if (manuel.vu > s.vu) s.vu = manuel.vu;
      local.ajouts = local.ajouts.filter((x) => x.id !== manuel.id);
      if (publies.has(manuel.id)) local.epuises[manuel.id] = manuel.vu || maintenant();
    } else if (!connu) nouveaux++;
    local.ajouts = local.ajouts.filter((x) => x.id !== s.id);
    local.ajouts.push(s);
  }
  return { nouveaux, inconnus, vides };
}
$('ouvrir-ajout').onclick = () => ouvrirAjout();
$('ouvrir-import').onclick = () => { $('json').value = ''; $('err-import').textContent = ''; $('dlg-import').showModal(); };
$('form-import').onsubmit = (e) => {
  e.preventDefault();
  try {
    const r = importer($('json').value);
    $('dlg-import').close();
    if (r.mode === 'cellule') {
      enregistrer(`${coord(r.cell)} : ${bilanCellule(r).join(', ') || 'aucun changement'}`);
    } else if (r.mode === 'zaaps') {
      masquees.delete('#zaap');
      const { nouveaux: n, inconnus } = r;
      enregistrer((n ? `${n} nouveau${n > 1 ? 'x' : ''} zaap${n > 1 ? 's' : ''}` : 'Aucun nouveau zaap')
        + (inconnus ? `. ${inconnus} hors de cette carte` : ''));
    } else {
      const { nouveaux: n, inconnus, vides } = r;
      enregistrer((n ? `${n} nouveau${n > 1 ? 'x' : ''} gisement${n > 1 ? 's' : ''}` : 'Aucun nouveau gisement')
        + (inconnus ? `. ${inconnus} récolte${inconnus > 1 ? 's' : ''} hors de cette carte` : '')
        + (vides ? `. ${vides} déjà épuisé${vides > 1 ? 's' : ''}, ignoré${vides > 1 ? 's' : ''}` : ''));
    }
  } catch (err) { $('err-import').textContent = err.message; }
};
function bilanCellule(r) {
  const parts = [];
  if (r.nouveaux) parts.push(`${r.nouveaux} nouveau${r.nouveaux > 1 ? 'x' : ''} gisement${r.nouveaux > 1 ? 's' : ''}`);
  if (r.maj) parts.push(`${r.maj} mis à jour`);
  if (r.vides) parts.push(`${r.vides} disparu${r.vides > 1 ? 's' : ''}, retiré${r.vides > 1 ? 's' : ''}`);
  return parts;
}

/* ---------- Relevés envoyés par l'extension ---------- */
// Renvoie ce qui a changé sur la carte, ou une chaîne vide.
function appliquerReleve(d) {
  const { cell: { id: cell }, ajoutes, retires } = importerCellule(d);
  if (Array.isArray(d.zaaps?.known)) {
    ajoutes.push(...importerZaaps(d.zaaps).noms);
  }
  if (d.village && !villages().some((v) => v.cell === cell)) { local.villages.push({ cell }); ajoutes.push('Village'); }
  for (const nom of Array.isArray(d.pnj) ? d.pnj : []) {
    if (typeof nom !== 'string' || !nom.trim() || nom.length > 60) continue;
    const connu = pnj().find((p) => p.nom === nom);
    if (connu?.cell === cell) continue;
    local.pnj = [...local.pnj.filter((p) => p.nom !== nom), { cell, nom }];
    ajoutes.push(connu ? `${nom} (a déménagé ici)` : nom);
  }
  if (Array.isArray(d.portails)) { // null : relevé impossible, on garde ce qu'on savait
    const avant = portails().filter((p) => p.cell === cell);
    const ici = d.portails.filter((p) => typeof p?.id === 'string' && typeof p.donjon === 'string' && Date.parse(p.ouvre) && ouvert(p))
      .map(({ id, donjon, ouvre, expire }) => ({ id, cell, donjon, ouvre, expire }));
    local.portails = [...local.portails.filter((p) => p.cell !== cell && ouvert(p)), ...ici];
    ici.filter((p) => !avant.some((a) => a.id === p.id)).forEach((p) => ajoutes.push(`Donjon ${nomDonjon(p)}`));
    avant.filter((p) => !ici.some((a) => a.id === p.id)).forEach((p) => retires.push(`Donjon ${nomDonjon(p)}`));
  }
  const presents = [];
  if (Array.isArray(d.monstres)) {
    noterFaune(cellById.get(cell).b, d.monstres);
    const vu = d.serverTime;
    local.rares = local.rares.filter((r) => r.cell !== cell || Date.parse(r.vu) > Date.parse(vu)); // reparti ou battu
    for (const m of d.monstres) {
      if (typeof m?.id !== 'string' || m.id.length > 80 || !estRare(m.id)) continue;
      const fiche = { cell, vu, min: m.min ?? null, max: m.max ?? null };
      if (!(Date.parse(local.monstres[m.id]?.vu) > Date.parse(vu))) local.monstres[m.id] = fiche;
      local.rares.push({ ...fiche, id: m.id });
      presents.push(`${nomMonstre(m.id)} ici ! (${niveaux(m) || 'niveau inconnu'})`);
    }
  }
  // Une ancienne extension n'envoie pas « failles » : on garde alors ce qu'on savait.
  if (Array.isArray(d.failles)) {
    const cle = (f) => `${f.role}|${f.vers}|${f.rompu}`, avant = new Set(local.failles.filter((f) => f.cell === cell).map(cle));
    const ici = d.failles.map((f) => nettoyerFaille(f, cell, d.serverTime)).filter(estFaille).slice(0, 10);
    local.failles = [...local.failles.filter((f) => f.cell !== cell), ...ici];
    for (const f of ici) if (!avant.has(cle(f))) presents.push(`${nomFaille(f)} ici !${f.rompu ? ' (fil rompu)' : f.vers ? ` (fil vers ${coord(cellById.get(f.vers))})` : ''}`);
    if (avant.size && !ici.length) retires.push('Faille');
  }
  // Sans message : le compteur monte à chaque combat, ce n'est pas une nouvelle. Une ancienne extension ne l'envoie pas.
  const compte = GroupesCalcul.noter(local.groupes[cell], d.groupes, d.serverTime);
  if (compte) local.groupes[cell] = compte;
  let berger = '';
  if (d.berger) {
    if (!(Date.parse(local.berger?.vu) > Date.parse(d.serverTime))) local.berger = { cell, vu: d.serverTime, etat: String(d.berger.etat) };
    berger = `le Berger est ici ! (${ETATS_BERGER[d.berger.etat] || 'état inconnu'})`;
  } else if (d.berger === null && local.berger?.cell === cell && Date.parse(d.serverTime) > Date.parse(local.berger.vu)) {
    local.berger = { ...local.berger, parti: true };
  }
  return [...presents, ...(berger ? [berger] : []), ...compter(ajoutes).map((x) => `+ ${x}`), ...compter(retires).map((x) => `− ${x}`)].join(', ');
}
function compter(noms) {
  const m = new Map();
  for (const n of noms) m.set(n, (m.get(n) || 0) + 1);
  return [...m].map(([nom, n]) => (n > 1 ? `${nom} ×${n}` : nom));
}
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-releves' || !Array.isArray(e.data.releves)) return;
  const textes = [], recus = [];
  // Du plus ancien au plus récent, pour que le dernier relevé d'un lieu l'emporte.
  for (const d of [...e.data.releves].sort((a, b) => Date.parse(a.serverTime) - Date.parse(b.serverTime))) {
    const recu = { cellId: d.cellId, serverTime: d.serverTime, bilan: '' };
    try {
      recu.bilan = appliquerReleve(d);
      // En automatique, une map sans changement ne mérite pas de message.
      if (recu.bilan || !d.auto) textes.push(`${coord(cellById.get(d.cellId))} : ${recu.bilan || 'aucun changement'}`);
    } catch (err) { recu.erreur = err.message; textes.push(err.message); }
    recus.push(recu);
  }
  if (!recus.length) return;
  enregistrer(textes.length > 1 ? `${textes.length} maps reçues du jeu` : textes[0]);
  window.postMessage({ type: 'moka-recus', recus }, location.origin);
});
// Deux onglets de la carte : reprendre ce que l'autre vient d'enregistrer, sinon le prochain enregistrement l'effacerait.
addEventListener('storage', (e) => {
  if (e.key !== CLE && e.key !== null) return;
  Object.assign(local, lireLocal());
  toutMaj();
});
// Un portail expiré quitte la carte tout seul ; le temps restant de la fiche suit.
setInterval(() => {
  if (portails().length !== donjonsAffiches) toutMaj();
  else if (choisie && portails().some((p) => p.cell === choisie.id) && !$('fiche').contains(document.activeElement)) majFiche();
}, 15000);

$('exporter').onclick = () => {
  const js = `// Gisements publiés sur la carte. Remplacer par le fichier exporté depuis la page.\nwindow.GISEMENTS = ${JSON.stringify(gisements(), null, 2)};\n// Gisements épuisés : évite qu’un import les fasse revenir.\nwindow.EPUISES = ${JSON.stringify({ ...EPUISES, ...local.epuises }, null, 2)};\n// Zaaps connus, un par cellule.\nwindow.ZAAPS = ${JSON.stringify(zaaps(), null, 2)};\n// Villages connus, un par cellule.\nwindow.VILLAGES = ${JSON.stringify(villages(), null, 2)};\n// PNJ connus. La quête est facultative et se remplit ici à la main.\nwindow.PNJ = ${JSON.stringify(pnj(), null, 2)};\n`;
  const a = el('a', { href: URL.createObjectURL(new Blob([js], { type: 'text/javascript' })), download: 'gisements.js' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- Sauvegarde complète ---------- */
const CLE_SAUVEGARDE = 'carte-moka-sauvegarde';
function majSauvegarde() {
  let le = null;
  try { le = localStorage.getItem(CLE_SAUVEGARDE); } catch { /* stockage bloqué */ }
  $('derniere-sauvegarde').textContent = le ? `Dernière sauvegarde : ${ilYA(le).replace('Vu ', '')}` : 'Jamais sauvegardé';
}
// Réglages et scans vivent dans l'extension ; sans elle, on sauvegarde la carte seule.
function etatExtension() {
  if (!gpsPret) return Promise.resolve(null);
  return new Promise((fin) => {
    const finir = (v) => { clearTimeout(limite); removeEventListener('message', suivi); fin(v); };
    const suivi = (e) => { if (e.source === window && e.origin === location.origin && e.data?.type === 'moka-sauvegarde') finir(e.data.etat); };
    const limite = setTimeout(() => finir(null), 1500);
    addEventListener('message', suivi);
    window.postMessage({ type: 'moka-sauver' }, location.origin);
  });
}
function etatCarte() {
  return {
    gisements: gisements(), epuises: { ...EPUISES, ...local.epuises }, zaaps: zaaps(), villages: villages(), pnj: pnj(),
    portails: portails(), berger: local.berger, rares: rares(), monstres: local.monstres, battus: local.battus, faune: local.faune, failles: failles(), groupes: local.groupes,
  };
}
// La file de travail n'existe que dans la version perso de l'extension : ailleurs, le fichier n'en contient pas.
const direFile = (etat, texte) => (etat?.file?.taches?.length ? `, ${texte} (${etat.file.taches.length} ligne${etat.file.taches.length > 1 ? 's' : ''})` : '');
$('sauvegarder').onclick = async () => {
  const carte = etatCarte(), extension = await etatExtension(), date = maintenant(), perso = Sauvegarde.exporter(localStorage), nb = perso['carte-moka-builds']?.builds?.length || 0;
  const fichier = new Blob([JSON.stringify({ format: 'carte-moka', version: 2, date, carte, extension, perso }, null, 1)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(fichier), download: `carte-moka-${date.slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  try { localStorage.setItem(CLE_SAUVEGARDE, date); } catch { /* la date est un simple rappel */ }
  majSauvegarde();
  toast(`Sauvegarde téléchargée : ${carte.gisements.length} gisements, ${carte.zaaps.length} zaaps${nb ? `, ${nb} build${nb > 1 ? 's' : ''}` : ''}${extension ? '' : ' (sans les scans : extension absente)'}${direFile(extension, 'avec ta file de travail')}`);
};
function fusionner(c, ami) {
  const liste = (x) => (Array.isArray(x) ? x : []), objet = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const date = (d) => Date.parse(d) || 0, texte = (x) => typeof x === 'string' && x.length > 0 && x.length <= 120;
  const surCarte = (x) => cellById.has(x?.cell);
  const bilan = { gisements: 0, zaaps: 0 };
  const connus = new Map([...publies, ...local.ajouts.map((s) => [s.id, s])]);
  for (const s of liste(c.gisements)) {
    if (!surCarte(s) || !texte(s.id) || !texte(s.resource)) continue;
    const deja = connus.get(s.id);
    if (deja && date(deja.vu) >= date(s.vu)) continue;
    const propre = { id: s.id, cell: s.cell, resource: s.resource, vu: date(s.vu) ? s.vu : '' };
    if (Number.isFinite(s.reste)) propre.reste = s.reste;
    if (texte(s.nom)) propre.nom = s.nom;
    if (texte(s.metier)) propre.metier = s.metier;
    local.ajouts = [...local.ajouts.filter((a) => a.id !== s.id), propre];
    connus.set(s.id, propre);
    if (!deja) bilan.gisements++;
  }
  for (const [id, d] of Object.entries(objet(c.epuises))) if (date(d) > date(epuiseLe(id))) local.epuises[id] = d;
  for (const z of liste(c.zaaps)) {
    if (!surCarte(z)) continue;
    const deja = zaaps().find((x) => x.cell === z.cell), code = !ami && texte(z.code) ? z.code : null;
    if (deja && (deja.code || !code)) continue;
    local.zaaps = [...local.zaaps.filter((x) => x.cell !== z.cell), code ? { cell: z.cell, code } : { cell: z.cell }];
    if (!deja) bilan.zaaps++;
  }
  for (const v of liste(c.villages)) if (surCarte(v) && !villages().some((x) => x.cell === v.cell)) local.villages.push({ cell: v.cell });
  for (const p of liste(c.pnj)) if (surCarte(p) && texte(p.nom) && !pnj().some((x) => x.nom === p.nom)) local.pnj.push({ cell: p.cell, nom: p.nom, ...(texte(p.quete) ? { quete: p.quete } : {}) });
  for (const p of liste(c.portails)) {
    if (surCarte(p) && texte(p.id) && texte(p.donjon) && date(p.ouvre) && ouvert(p) && !local.portails.some((x) => x.id === p.id)) local.portails.push({ id: p.id, cell: p.cell, donjon: p.donjon, ouvre: p.ouvre, expire: p.expire });
  }
  if (surCarte(c.berger) && date(c.berger.vu) > date(local.berger?.vu)) local.berger = { cell: c.berger.cell, vu: c.berger.vu, etat: String(c.berger.etat), parti: !!c.berger.parti };
  const nombre = (n) => (Number.isFinite(n) ? n : null);
  for (const [id, m] of Object.entries(objet(c.monstres))) {
    if (texte(id) && surCarte(m) && date(m.vu) > date(local.monstres[id]?.vu)) local.monstres[id] = { cell: m.cell, vu: m.vu, min: nombre(m.min), max: nombre(m.max) };
  }
  for (const f of liste(c.failles)) {
    if (!surCarte(f) || !date(f.vu) || !estFaille(f)) continue;
    if (local.failles.some((x) => x.cell === f.cell && date(x.vu) > date(f.vu))) continue; // plus frais ici
    const n = nettoyerFaille(f, f.cell, f.vu);
    local.failles = [...local.failles.filter((x) => x.cell !== f.cell || (date(x.vu) === date(f.vu) && (x.role !== n.role || x.vers !== n.vers))), n];
  }
  // Le compteur est celui de la map, pas du joueur : celui d'un ami vaut autant, le plus récent l'emporte.
  for (const [cell, f] of Object.entries(relireGroupes(c.groupes))) if (date(f.vu) > date(local.groupes[cell]?.vu)) local.groupes[cell] = f;
  for (const r of liste(c.rares)) {
    if (surCarte(r) && texte(r.id) && date(r.vu) && !local.rares.some((x) => x.cell === r.cell && x.id === r.id)) local.rares.push({ cell: r.cell, id: r.id, vu: r.vu, min: nombre(r.min), max: nombre(r.max) });
  }
  for (const [b, f] of Object.entries(objet(c.faune))) {
    if (parBiome.has(b)) noterFaune(b, Object.entries(objet(f)).filter(([, n]) => Array.isArray(n)).map(([id, n]) => ({ id, min: n[0], max: n[1] })));
  }
  if (!ami) for (const [id, d] of Object.entries(objet(c.battus))) if (texte(id) && date(d) && !local.battus[id]) local.battus[id] = d;
  return bilan;
}
$('restaurer').onclick = () => { $('form-restaurer').reset(); $('err-restaurer').textContent = ''; $('dlg-restaurer').showModal(); };
$('form-restaurer').onsubmit = async (e) => {
  e.preventDefault();
  let d = null;
  try { d = JSON.parse(await $('fichier').files[0].text()); } catch { /* message ci-dessous */ }
  if (d?.format !== 'carte-moka' || !d.carte || typeof d.carte !== 'object') { $('err-restaurer').textContent = 'Ce fichier n’est pas une sauvegarde de la carte.'; return; }
  if (d.version > 2) { $('err-restaurer').textContent = 'Cette sauvegarde vient d’une version plus récente de la carte.'; return; }
  const avant = JSON.stringify(local), ami = $('ami').checked, b = fusionner(d.carte, ami);
  if (!ami && d.extension) window.postMessage({ type: 'moka-restaurer', etat: d.extension }, location.origin);
  // Builds, objets déjà eus, objectifs, réglages : à toi seulement, jamais depuis la sauvegarde d'un ami.
  let p = null, rate = '';
  if (!ami && d.perso) try { p = Sauvegarde.importer(localStorage, d.perso); } catch { rate = '. Tes builds et objectifs n’ont pas pu être ajoutés : stockage du navigateur plein'; }
  if (!ami && d.extension && !gpsPret) rate += `. Extension absente : tes scans${d.extension.file ? ' et ta file de travail' : ''} n’ont pas pu revenir`;
  const nb = p?.bilan.builds || 0, file = !ami && gpsPret ? direFile(d.extension, 'ta file de travail, en pause') : '';
  $('dlg-restaurer').close();
  enregistrer(`Restauré : ${b.gisements} gisement${b.gisements > 1 ? 's' : ''}, ${b.zaaps} zaap${b.zaaps > 1 ? 's' : ''}${nb ? `, ${nb} build${nb > 1 ? 's' : ''}` : ''} ajoutés${file}${rate}`, () => {
    if (p) Sauvegarde.annuler(localStorage, p.avant);
    Object.assign(local, JSON.parse(avant));
    sauver(); toutMaj();
  });
};
majSauvegarde();
document.querySelectorAll('[data-fermer]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

/* ---------- Recherche ---------- */
function lireCoord(t) {
  const m = t.trim().match(/^\(?\s*(\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(\d{1,3}(?:\.\d+)?)\s*\)?$/);
  return m && [Number(m[1]), Number(m[2])];
}
function ouvrirCoord([x, y]) {
  if (x > W || y > H) return `Les coordonnées vont de 0 à ${W}.`;
  const c = celluleEn(x, y);
  allerA(x, y);
  choisir(c || null);
  return c ? '' : `${x}, ${y} est en mer.`;
}
$('recherche').onsubmit = (e) => {
  e.preventDefault();
  const t = $('q').value, xy = lireCoord(t);
  if (!t.trim()) return;
  if (xy) { $('message').textContent = ouvrirCoord(xy); if (mobile()) $('filtres').open = false; return; }
  const lieu = LIEUX.find((l) => simplifier(t).replace(/s\b/g, '') === simplifier(l.nom));
  if (lieu) {
    if (lieu.code === '#rare') $('monstres').open = true;
    const pts = lieu.liste().map((x) => cellById.get(x.cell).c);
    if (!pts.length) { $('message').textContent = `Aucun ${lieu.nom.toLowerCase()} connu.`; return; }
    montrerSeulement([lieu.code], pts);
    return;
  }
  const perso = t.trim().length > 2 && pnj().find((p) => simplifier(p.nom).startsWith(simplifier(t)));
  if (perso) {
    const cell = cellById.get(perso.cell);
    montrerSeulement(['#pnj'], [cell.c]);
    choisir(cell);
    return;
  }
  const id = t.trim().length > 2 && Object.keys(window.MONSTRES_RARES).find((k) => simplifier(nomMonstre(k)).includes(simplifier(t)));
  if (id) {
    const v = cellById.get(local.monstres[id]?.cell);
    if (v) { allerA(...v.c); choisir(v); }
    $('message').textContent = `${nomMonstre(id)} : ${v ? 'dernier endroit vu' : 'pas encore vu'}.`;
    return;
  }
  const mob = t.trim().length > 2 && Object.keys(window.MONSTRES).find((k) => simplifier(nomFaune(k)).includes(simplifier(t)));
  if (mob && biomesDe(mob).length) { $('message').textContent = ''; viserMonstre(mob); return; }
  const cat = catalogue(), trouves = cat.filter((r) => simplifier(r.nom).includes(simplifier(t)));
  const codes = new Set(trouves.map((r) => r.code));
  const pts = gisements().filter((s) => codes.has(s.resource)).map((s) => cellById.get(s.cell).c);
  if (!trouves.length && t.trim().length > 2) {
    const b = [...parBiome.keys()].find((k) => [nomZaap(k), nomBiome(k)].some((n) => simplifier(n).includes(simplifier(t))));
    if (b) { $('message').textContent = ''; viserBiome(b); return; }
  }
  if (!pts.length && trouves.length && viserRessource(trouves[0].code)) { $('message').textContent = 'Pas encore de gisement connu : voici où chercher.'; return; }
  if (!pts.length) { $('message').textContent = trouves.length ? 'Aucun gisement connu pour cette ressource.' : 'Aucune ressource de ce nom.'; return; }
  montrerSeulement(codes, pts);
};
function montrerSeulement(codes, pts) {
  const garder = new Set(codes);
  $('message').textContent = '';
  masquees.clear();
  for (const code of [...LIEUX, ...catalogue()].map((r) => r.code)) if (!garder.has(code)) masquees.add(code);
  choisir(null); majListe(); majReperes();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  cadrer(Math.min(...xs) - 25, Math.min(...ys) - 25, Math.max(...xs) + 25, Math.max(...ys) + 25, 9);
}

/* ---------- Souris, tactile, clavier ---------- */
const doigts = new Map();
let bouge = 0;
const versCarte = (e) => [(e.clientX - vue.x) / vue.k, (e.clientY - vue.y) / vue.k];
canvas.addEventListener('pointerdown', (e) => {
  if (selection) { selection = { de: [e.clientX, e.clientY] }; canvas.setPointerCapture(e.pointerId); return; }
  if (!doigts.size) bouge = 0;
  doigts.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (selection?.de) { selection.a = [e.clientX, e.clientY]; demander(); return; }
  const avant = doigts.get(e.pointerId);
  if (!avant) {
    const [x, y] = versCarte(e), c = celluleEn(x, y);
    $('curseur').textContent = c ? `${Math.round(x)}, ${Math.round(y)}  ${biome(c)}` : '';
    if (c !== survolee) { survolee = c; demander(); }
    return;
  }
  const dx = e.clientX - avant[0], dy = e.clientY - avant[1];
  bouge += Math.hypot(dx, dy);
  if (doigts.size === 1) {
    if (bouge < 5) return;
    zone.classList.add('glisse');
    vue.x += dx; vue.y += dy;
    borner(); demander();
  } else if (doigts.size === 2) {
    const autre = [...doigts].find(([id]) => id !== e.pointerId)[1];
    const d0 = Math.hypot(avant[0] - autre[0], avant[1] - autre[1]), d1 = Math.hypot(e.clientX - autre[0], e.clientY - autre[1]);
    if (d0 > 0) zoomer(d1 / d0, (e.clientX + autre[0]) / 2, (e.clientY + autre[1]) / 2);
    vue.x += dx / 2; vue.y += dy / 2;
  }
  doigts.set(e.pointerId, [e.clientX, e.clientY]);
});
function lever(e) {
  if (selection?.de) { if (e.type === 'pointerup' && selection.a) finirZone(); else choisirZone(false); return; }
  const clic = e.type === 'pointerup' && doigts.size === 1 && bouge < 5;
  doigts.delete(e.pointerId);
  zone.classList.remove('glisse');
  if (!clic) return;
  const c = celluleEn(...versCarte(e));
  if (modeBiome && c) basculerBiome(c.b); else if (!modeBiome) choisir(c || null);
}
canvas.addEventListener('pointerup', lever);
canvas.addEventListener('pointercancel', lever);
canvas.addEventListener('pointerleave', () => { survolee = null; $('curseur').textContent = ''; demander(); });
zone.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomer(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
}, { passive: false });
zone.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
  if (d) { vue.x += d[0]; vue.y += d[1]; borner(); demander(); }
  else if (e.key === '+' || e.key === '=') zoomer(1.4);
  else if (e.key === '-') zoomer(1 / 1.4);
  else if (e.key === 'Escape') { if (selection) choisirZone(false); if (modeBiome) choisirBiome(false); choisir(null); }
  else return;
  e.preventDefault();
});
$('plus').onclick = () => zoomer(1.5);
$('moins').onclick = () => zoomer(1 / 1.5);
$('monde').onclick = monde;
addEventListener('resize', () => { borner(); demander(); });
function lireLien() {
  const monstre = location.hash.match(/^#monstre=([a-z_]+)$/)?.[1]; // depuis le Bestiaire
  if (monstre && biomesDe(monstre).length) { viserMonstre(monstre); return true; }
  const res = location.hash.match(/^#ressource=([a-z_]+)$/)?.[1], pts = res ? gisements().filter((s) => s.resource === res && cellById.has(s.cell)).map((s) => cellById.get(s.cell).c) : []; // depuis Objets
  if (pts.length) { montrerSeulement([res], pts); return true; }
  const zones = res ? Object.entries(window.RESSOURCES_BIOMES).filter(([, v]) => Object.values(v).flat().includes(res)).map(([b]) => b) : [], cs = window.CARTE.cells.filter((c) => zones.includes(c.b)).map((c) => c.c);
  if (cs.length) { montrerSeulement([res], cs); $('message').textContent = `Aucun gisement connu. À chercher ici : ${zones.map((b) => nomBiome(b)).join(', ')}.`; return true; }
  const xy = lireCoord(decodeURIComponent(location.hash.slice(1)));
  if (xy) $('message').textContent = ouvrirCoord(xy);
  return !!xy;
}
addEventListener('hashchange', lireLien);

/* ---------- Démarrage ---------- */
$('edition').hidden = !editable;
if (mobile()) $('filtres').open = $('recoltes').open = false;
toutMaj();
construireFaune();
construireFlore();
if (!lireLien()) monde();
