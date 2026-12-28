'use strict';
// Écrans Métiers et Mokas. Les données viennent de l'extension (carte.js), les calculs d'equipe-calcul.js.
const C = window.EquipeCalcul;
const MIN = 6e4, CLE = 'carte-moka-equipe';

/* ---------- Libellés ---------- */
// Noms courts des métiers ; ceux de data/noms.js désignent des familles de ressources.
const METIERS = { mining: ['Mine', '#8fa3b5'], logging: ['Bois', '#2f9e5b'], farmer: ['Ferme', '#ff9a1f'], cooking: ['Cuisine', '#e0702f'] };
const BATS = { // nom, lieu, métier, symbole, couleur
  farm: ['Ferme', 'à la ferme', 'farmer', 'farmer', '#ff9a1f'],
  logging_site: ['Forêt', 'à la forêt', 'logging', 'logging', '#2f9e5b'],
  quarry_site: ['Carrière', 'à la carrière', 'mining', 'mining', '#8fa3b5'],
  smelter: ['Fonderie', 'à la fonderie', null, 'fonderie', '#e0702f'],
};
// Les stats de getMokas sont brutes : « HealthPoint » est la Vitalité, pas les points de vie affichés par le jeu.
const STATS = [['HealthPoint', 'Vitalité', 'Vitalité'], ['Strength', 'Force', 'Force'], ['Intelligence', 'Intelligence', 'Intel.'], ['Agility', 'Agilité', 'Agilité'], ['Luck', 'Chance', 'Chance'], ['Wisdom', 'Sagesse', 'Sagesse'], ['PhysicalDefense', 'Défense physique', 'Déf. phys.'], ['MagicDefense', 'Défense magique', 'Déf. mag.']];
const PARTIES = { mokas: 'les Mokas', missions: 'les récoltes sur la carte', cultures: 'le travail à la base', base: 'les bâtiments et les métiers', cuisine: 'la cuisine' };
const RAISONS = { stock_limited: 'le gisement est vide', no_stock: 'plus rien à récolter à l’arrivée', target_depleted: 'gisement vidé avant l’arrivée', requirements_lost: 'prérequis de récolte perdus', recalled: 'rappelé plus tôt' };
const FORMES = { // reprises de app.js, puis celles propres à cet écran
  mining: ['M7 3h10l5 7-10 12L2 10z', 'M2 10h20M8 10l4 11 4-11'],
  logging: ['M12 1l8 11h-4l4 6h-6v5h-4v-5H4l4-6H4z', ''],
  farmer: ['M12 23C3 17 3 8 12 1c9 7 9 16 0 22z', 'M12 8v14M12 14l4-4M12 17l-4-4'],
  other: ['M12 2a10 10 0 1 0 .01 0z', ''],
  zaap: ['M2 22V11a10 10 0 0 1 20 0v11h-6V11a4 4 0 0 0-8 0v11z', ''],
  pnj: ['M12 1.5a5 5 0 1 1-.01 0zM3 22c0-6 4-9 9-9s9 3 9 9z', ''],
  rare: ['M12 1l3.2 7.3 7.8.7-5.9 5.3L18.8 22 12 18l-6.8 4 1.7-7.7L1 9l7.8-.7z', ''],
  village: ['M12 2l10 9h-3v11H5V11H2z', 'M10 22v-7h4v7'],
  cooking: ['M3 10h18v5a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z', 'M8 7c-2-2 2-3 0-5M13 7c-2-2 2-3 0-5M18 7c-2-2 2-3 0-5'],
  fonderie: ['M3 22V10l4-3V2h10v5l4 3v12z', 'M8 22v-5a4 4 0 0 1 8 0v5M7 7h10'],
  patte: ['M12 11c4 0 7 4 7 7.5 0 5-4 3-7 3s-7 2-7-3C5 15 8 11 12 11zM4 6a2.2 2.7 0 1 0 .01 0zM9 1.5a2.2 2.7 0 1 0 .01 0zM15 1.5a2.2 2.7 0 1 0 .01 0zM20 6a2.2 2.7 0 1 0 .01 0z', ''],
  bouclier: ['M12 1.500l9 3.200v6.800c0 5.500-3.700 9.500-9 11.500-5.300-2-9-6-9-11.500V4.700z', 'M12 5v14M7 10h10'],
  parchemin: ['M6 2h14v15c0 3-1 5-4 5H5c-2 0-3-1.500-3-3.500V16h4z', 'M10 7h6M10 11h6M6 16h9v3'],
  sac: ['M8 7V5a4 4 0 0 1 8 0v2h2c3 3 4 6 4 9 0 4-3 6-6 6H8c-3 0-6-2-6-6 0-3 1-6 4-9z', 'M8 7h8M8 14h8'],
  atelier: ['M1 6h5v-2h16c0 5-4 6-7 7v5l4 3v3H5v-3l4-3v-5C5 11 2 10 1 6z', ''],
};

/* ---------- Petits outils ---------- */
const $ = (id) => document.getElementById(id);
const S = String, deux = (n) => S(n).padStart(2, '0');
function h(tag, props = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  e.append(...enfants.flat().filter((x) => x != null && x !== false));
  return e;
}
// Les codes viennent du jeu : ne lire que les entrées propres d'une table.
const propre = (table, code) => (table && Object.hasOwn(table, code) ? table[code] : undefined);
function sym(code, couleur, cls = '', style = {}) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', `sym ${cls}`);
  for (const [k, v] of Object.entries(style)) s.style.setProperty(k, v);
  const [forme, reflet] = propre(FORMES, code) || FORMES.other;
  for (const [c, d] of [['halo', forme], ['forme', forme], ['reflet', reflet]]) {
    if (!d) continue;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', c); p.setAttribute('d', d);
    if (c === 'forme') p.style.fill = couleur;
    s.append(p);
  }
  return s;
}
const ecrire = (e, texte) => { if (e.textContent !== texte) e.textContent = texte; };
const maj1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lisible = (code) => maj1(S(code || '').replaceAll('_', ' '));
const enumerer = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
const nomRes = (code) => propre(window.RESSOURCES, code)?.nom || propre(window.OBJETS, code) || lisible(code) || 'Ressource inconnue';
const metierDe = (code) => propre(METIERS, code) || [lisible(code), '#c5d6d9'];
const batDe = (code) => propre(BATS, code) || [lisible(code) || 'Bâtiment inconnu', `à la base (${lisible(code) || 'bâtiment inconnu'})`, null, 'other', '#c5d6d9'];
const biomeDe = (code) => propre(window.BIOMES, code) || [lisible(code) || 'Biome inconnu', '#d9cdb8'];
function duree(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), mn = Math.floor(s / 60);
  return mn >= 60 ? `${Math.floor(mn / 60)} h ${deux(mn % 60)} min` : mn ? `${mn} min ${deux(s % 60)} s` : `${s} s`;
}
const minutes = (ms) => { const n = Math.max(1, Math.round(ms / MIN)); return n < 60 ? `${n} min` : n < 1440 ? `${Math.floor(n / 60)} h ${deux(n % 60)}` : `${Math.floor(n / 1440)} j`; };
const ilYA = (ms) => (ms < MIN ? `${Math.max(0, Math.floor(ms / 1000))} s` : minutes(Math.floor(ms / MIN) * MIN));
// Une heure du serveur, montrée à l'heure de l'ordinateur ; le jour est précisé s'il change.
function heure(t) {
  const d = new Date(t - decalage()), autreJour = d.toDateString() !== new Date().toDateString();
  return `${d.getHours()}\u00a0h\u00a0${deux(d.getMinutes())}${autreJour ? ` ${d.toLocaleDateString('fr-FR', { weekday: 'long' })}` : ''}`;
}
const unites = (n) => `${n} unité${n > 1 ? 's' : ''}`;
const nb = (v) => (v == null ? '–' : S(v));
// Reconstruit un bloc en gardant le clavier au même endroit.
function refaire(bloc, enfants) {
  const f = bloc.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  bloc.replaceChildren(...enfants);
  if (f) for (const e of bloc.querySelectorAll('[data-f]')) if (e.dataset.f === f) { e.focus({ preventScroll: true }); break; }
}

/* ---------- Données ---------- */
const cases = new Map((window.CARTE?.cells || []).map((c) => [c.id, c]));
let eq = null, portraits = {}, prep = C.preparer(C.nettoyer({ le: 1 }));
let contact = null; // null : aucune nouvelle de l'extension ; sinon 'ok', 'ancienne' ou 'recharger'
let attente = null, manuel = false; // heure de la première demande restée sans réponse
const ouverture = Date.now(), relancees = new Map();
let relance;

const decalage = () => eq?.decalage || 0;
const maintenant = () => Date.now() + decalage();
const derniereLecture = () => (!eq ? null : eq.manques.length ? Math.max(0, ...Object.values(eq.lus)) || null : eq.le);
const muet = () => attente != null && Date.now() - attente > 12000;
// Données trop vieilles pour affirmer : la page est relue chaque minute quand tout va bien.
const doute = () => !eq || prep.perimee.has('mokas') || Date.now() - eq.le > 150000;

function demander() {
  if (document.hidden) return;
  attente ??= Date.now();
  window.postMessage({ type: 'moka-equipe-demande' }, location.origin);
}
function recevoir(brut, images) {
  const v = C.nettoyer(brut), nouveau = !!v && v.le <= Date.now() + MIN && v.le > (eq?.le || 0);
  let change = nouveau;
  if (images && typeof images === 'object') {
    const p = Object.fromEntries(Object.entries(images).filter(([, s]) => typeof s === 'string' && /^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(s)));
    if (Object.keys(p).sort().join() !== Object.keys(portraits).sort().join()) { portraits = p; change = true; }
  }
  if (nouveau) { eq = v; prep = C.preparer(eq, (id) => cases.get(id)); }
  // Le jeu n'est pas relu avant dix secondes : des données aussi fraîches valent réponse.
  if (eq && attente != null && eq.le >= attente - 10500) { attente = null; manuel = false; }
  if (nouveau) programmer();
  if (change) afficher();
  return change;
}
// Une seule relecture après chaque fin attendue ; dix secondes au moins séparent deux lectures.
function programmer() {
  clearTimeout(relance);
  const x = C.prochaineRelance(C.echeances(prep, maintenant()), relancees);
  if (!x) return;
  const dans = Math.max(x.le - maintenant() + 3000, eq.le + 10200 - Date.now());
  relance = setTimeout(() => {
    for (const y of C.echeances(prep, 0)) if (y.le <= maintenant()) relancees.set(y.cle, y.le);
    demander();
  }, Math.min(dans, 2 ** 31 - 1));
}
function garder() {
  try { localStorage.setItem(CLE, JSON.stringify({ equipe: eq, portraits })); } catch {
    try { localStorage.setItem(CLE, JSON.stringify({ equipe: eq })); } catch { /* stockage plein : l'extension garde sa propre copie */ }
  }
}
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || typeof e.data?.type !== 'string') return;
  const { type } = e.data;
  if (type === 'moka-equipe') {
    const premier = contact !== 'ok', jamais = jamaisLu();
    contact = e.data.recharger ? 'recharger' : 'ok';
    if (jamais) setTimeout(() => marquerMenu(vueBonus), 0); // l'extension est là : ordre habituel des onglets
    if (contact === 'ok') {
      if (recevoir(e.data.equipe, e.data.portraits)) garder();
      if (premier) demander(); // la demande d'ouverture a pu partir avant que l'extension écoute
    }
    tic();
  } else if (contact == null && ['moka-position', 'moka-trajet', 'moka-caravanes', 'moka-releves'].includes(type)) contact = 'ancienne';
});

/* ---------- Bandeau d'état ---------- */
function etatLecture() {
  const l = derniereLecture(), age = l && Date.now() - l;
  const suite = l ? 'Voici les dernières données connues.' : '';
  let a = null;
  if (contact === 'recharger') a = ['L’extension a été mise à jour. Recharge cette page.', suite];
  else if (contact !== 'ok' && Date.now() - ouverture > 4000 && (contact || eq)) { // jamais eu l'extension : rien d'anormal, voir bonus()
    a = contact === 'ancienne' ? ['Ton extension est trop ancienne pour cet écran.', `Ouvre chrome://extensions, clique sur ↻, puis recharge le jeu et cette page. ${suite}`]
      : ['L’extension ne répond pas.', `Vérifie qu’elle est installée et active dans Chrome, puis recharge cette page. ${suite}`];
  } else if (contact === 'ok' && muet()) a = [`Le jeu ne répond pas, son onglet est sans doute fermé.${l ? ` Dernières données il y a ${minutes(age)}.` : ''}`, 'Ouvre le jeu et connecte-toi. S’il est déjà ouvert, recharge son onglet.'];
  else if (eq?.erreur === 'session') a = ['Ta session du jeu a expiré.', `Reconnecte-toi au jeu, puis actualise. ${suite}`];
  else if (eq?.erreur === 'muet') a = ['Le jeu est ouvert, mais son serveur ne répond pas.', suite];
  else if (eq?.manques.length) a = ['Une partie du jeu n’a pas pu être lue.', `${maj1(enumerer(eq.manques.map((m) => `${PARTIES[m.partie]} (${m.le ? `données d’il y a ${minutes(Date.now() - m.le)}` : 'aucune donnée'})`)))}.`];
  $('alerte').hidden = !a;
  if (a) { ecrire($('alerte').firstChild, a[0]); ecrire($('alerte').lastChild, a[1]); }
  const lu = `${l ? `Lu il y a ${ilYA(age)}` : 'Aucune donnée pour l’instant'}${manuel && attente != null && !muet() ? ', lecture en cours…' : ''}`;
  ecrire($('age'), lu); for (const e of document.querySelectorAll('.age-equipe')) ecrire(e, lu);
}

/* ---------- Sans extension ---------- */
// besoin : l'écran ne montre que ta partie, il est vide sans elle. Sinon : ce qu'elle ajoute à un écran déjà utile.
const BONUS = {
  accueil: [false, 'Ton équipe, tes récoltes en cours et ce que tu peux faire tout de suite.'],
  metiers: [true, 'Cet écran montre ce que fait chacun de tes Mokas et quand il revient.'], base: [true, 'Cet écran montre tes bâtiments, qui y travaille et les niveaux de métier de tes Mokas.'],
  mokas: [true, 'Cet écran compare les stats de tes Mokas.'], opti: [true, 'Cet écran conseille quoi mettre sur chacun de tes Mokas.'],
  sac: [true, 'Cet écran montre ton sac.'], marche: [true, 'Cet écran montre le marché et tes offres.'],
  gisements: [false, 'Qui, dans ton équipe, peut récolter chaque ressource.'], builds: [false, 'Partir de tes vrais Mokas et de tes vrais objets.'], ateliers: [false, 'Ce que tu peux fabriquer avec ton sac, et ce qu’il te manque.'],
  trouver: [false, 'Ce que tu as déjà eu, et ce qu’il te reste à trouver.'], quetes: [false, 'Tes quêtes finies et ton avancée.'], bestiaire: [false, 'Les monstres que tu as battus et le butin qu’il te manque.'],
};
let vueBonus = 'accueil';
function bonus(v = vueBonus) {
  vueBonus = v;
  const sans = contact == null && !eq && (jamaisLu() || Date.now() - ouverture > 1500), x = sans && propre(BONUS, v), b = $('bonus');
  document.body.classList.toggle('sans-ext', sans); document.body.classList.toggle('sans-contenu', !!(x && x[0]));
  b.hidden = !x;
  if (!x || b.dataset.vue === v) return;
  b.parentElement.append(b); // les infos d'abord, le bonus après
  b.dataset.vue = v; b.className = `feuille bonus ${x[0] ? 'besoin' : ''}`;
  b.replaceChildren(h('div', {}, h('strong', {}, x[0] ? 'Il faut l’extension pour cet écran' : 'En bonus, avec l’extension'), h('span', {}, `${x[1]}${x[0] ? ' L’extension lit ta partie dans le jeu, sur ordinateur.' : ''}`), x[0] && h('div', { class: 'deja' }, h('span', {}, 'Déjà visible sans elle :'), ecransDe(groupeDe(v)).filter((y) => !BESOIN_EXT.has(y)).map((y) => h('a', { class: 'btn', href: adresse(y) }, VUES[y][0])))), h('a', { class: `btn ${x[0] ? 'p' : ''}`, href: 'installer.html' }, 'Installer l’extension'));
}

/* ---------- Médaillons ---------- */
function med(m, cls = '') {
  const image = propre(portraits, m.portrait), c = teinteDe(m.id);
  return h('span', { class: `med ${cls}`, 'aria-hidden': 'true', style: { '--c': c } }, image ? visage(image) : [...m.nom].slice(0, 2).join(''));
}
const boutonNom = (m) => h('button', { type: 'button', class: 'nom', 'aria-haspopup': 'dialog', 'data-f': `nom:${m.id}`, onclick: () => ouvrir(m.id) }, m.nom);

/* ---------- Textes d'une activité ---------- */
function meilleurs(m) {
  const l = Object.entries(m.metiers).filter(([, v]) => v.niv > 0);
  if (!l.length) return prep.manque('base') ? 'Métiers pas encore lus' : 'Aucun métier pratiqué';
  const max = Math.max(...l.map(([, v]) => v.niv)), noms = l.filter(([, v]) => v.niv === max).map(([c]) => metierDe(c)[0]);
  return `${noms.length > 1 ? 'Meilleurs métiers' : 'Meilleur métier'} : ${enumerer(noms)}, niveau ${max}`;
}
function nomEtat({ code, a, deduit }) {
  const n = { libre: 'Libre', faim: 'Bloqué par la faim', combat: 'En combat', occupe: 'Occupé', verifier: 'Terminé, à vérifier', relancer: 'Sans travail', attente: 'En attente', soins: 'Aux soins',
    route: 'En route', file: 'En file d’attente', recolte: 'En récolte', retour: 'Sur le retour', base: 'Au travail à la base', chantier: 'Sur un chantier', cuisine: 'En cuisine' }[code]
    || (a.bat === 'smelter' ? 'À la fonderie' : 'À l’atelier');
  return deduit ? `${n}, sans doute` : n; // étape calculée, pas encore confirmée par une lecture
}
function ou(e, m) {
  const { code, a } = e;
  if (a.genre === 'carte') return a.lieu ? [`${biomeDe(a.lieu.biome)[0]}, `, h('a', { href: `index.html#${a.lieu.x},${a.lieu.y}`, title: 'Voir sur la carte', 'data-f': `lieu:${m.id}` }, `map\u00a0${Math.round(a.lieu.x)},\u00a0${Math.round(a.lieu.y)}`)] : ['Sur la carte, case inconnue'];
  if (a.genre === 'occupe') return [a.ou === 'carte' ? 'Sur la carte' : a.ou === 'base' ? 'À la base' : 'Lieu inconnu'];
  if (a.genre === 'cuisine') return ['À la cuisine du camp'];
  if (code === 'combat') return ['Sur la carte ou en donjon'];
  if (code === 'faim') return ['Il ne peut rien commencer'];
  if (code === 'libre') return [doute() ? 'Sans tâche à la dernière lecture' : 'Sans tâche'];
  return [maj1(batDe(a.bat)[1])];
}
// Phrase pour les états sans trajet dessiné.
function phrase(m, e, t) {
  const { code, a } = e;
  if (code === 'libre') {
    const r = e.rentree, raison = r && propre(RAISONS, r.raison);
    return `${r ? `Vient de rentrer ${r.nb > 0 ? `avec ${r.nb} × ${nomRes(r.res)}` : 'sans récolte'}${raison ? ` (${raison})` : ''}, il y a ${minutes(t - r.le)}. ` : ''}${meilleurs(m)}`;
  }
  if (code === 'faim') return `Nourris-le dans le jeu pour qu’il reparte. ${meilleurs(m)}`;
  if (code === 'combat') return 'Un combat est en cours.';
  if (code === 'occupe') return a.ou === 'carte' ? 'Occupé, le détail de sa récolte n’est pas connu.' : 'Occupé, le jeu ne dit pas à quoi.';
  if (code === 'verifier') return `${a.stockAvant ? 'Son gisement devait être vide' : 'La fin était prévue'} il y a ${ilYA(t - e.depuis)}. Pas encore confirmé par le jeu.`;
  if (code === 'relancer' && a.pret && a.reste > 0) return `Il ne fait rien : un site est prêt (${nomRes(a.pret)}, ${unites(a.stock)}). Il lui reste ${minutes(a.reste)} de travail.`;
  if (code === 'relancer') return `Son temps de travail est fini, à relancer dans le jeu.${a.faim ? ' Il doit manger avant.' : ''}`;
  if (code === 'soins') return 'S’occupe des cultures pour enrichir la récolte.';
  if (code === 'attente') return a.genre === 'atelier' ? 'Affecté ici, sans fabrication en cours.' : 'Attend un site prêt, ou à relancer dans le jeu.';
  return '';
}
const xpAttendue = ({ xp }) => (xp?.gain > 0 ? `, ≈\u00a0+${xp.gain}\u00a0XP${xp.niv ? ` (niveau ${xp.niv} à la fin)` : ''}` : '');
const quantite = (e) => quoiFait(e) + xpAttendue(e);
function quoiFait(e) {
  const { code, a } = e;
  if (a.genre === 'cuisine') return a.recette ? `${nomRes(a.recette)}${a.nb > 1 ? ` : ${a.nb} plats` : ''}` : 'Plat inconnu';
  if (a.genre === 'chantier') return a.vers ? `Amélioration vers le niveau ${a.vers}` : 'Amélioration du bâtiment';
  if (a.genre === 'atelier') {
    const l = e.produits || a.produits.map((p) => ({ res: p.res, nb: null }));
    // Déjà obtenus pendant cette session ; mélangés s'il y a plusieurs recettes, donc comptés seulement s'il n'y en a qu'une.
    const faits = l.length === 1 && l[0].nb != null ? C.unites(a).filter((x) => x <= e.p).length * (a.produits[0].par || 1) : 0;
    const quoi = l.map((p) => `${nomRes(p.res)}${faits ? ` : ${faits} fait${faits > 1 ? 's' : ''}, ${p.nb ? `encore environ ${p.nb}` : 'pas d’autre'} d’ici la fin` : p.nb == null ? '' : p.nb ? ` : encore environ ${p.nb} d’ici la fin` : ' : aucun de plus d’ici la fin'}`).join(', ') || 'Fabrication inconnue';
    return `${quoi}${a.equipe > 1 ? `, production commune à ${a.equipe} Mokas` : ''}${a.manque ? '. Il manque des matériaux' : ''}`;
  }
  const res = nomRes(a.res);
  if (a.genre === 'base') return e.reste == null ? `${res} : quantité inconnue` : `${res} : encore environ ${unites(e.reste)} d’ici la fin`;
  if (e.total == null) return `${res} : quantité inconnue`;
  if (code === 'route' || code === 'file') return `${res} : ${unites(e.total)} prévue${e.total > 1 ? 's' : ''}`;
  if (code === 'retour') return `${res} : ${unites(e.total)}${a.prevu > e.total ? ` sur ${a.prevu}` : ''}${propre(RAISONS, a.raison) ? `, ${RAISONS[a.raison]}` : ''}`;
  return `${res} : environ ${e.fait} sur ${unites(e.total)}`;
}
function etape(e) {
  const { code, a, etape: x } = e, l = [];
  if (code === 'file' && a.rang) l.push(`${a.rang}${a.rang === 1 ? 're' : 'e'} dans la file`);
  if (x?.[0] === 'arrivee') l.push(`Arrive à ${heure(x[1])}`);
  if (x?.[0] === 'debut') l.push(x[1] ? `Commence vers ${heure(x[1])}` : 'Début inconnu');
  if (x?.[0] === 'travail') l.push(`Récolte finie ${x[2] ? 'à' : 'vers'} ${heure(x[1])}`);
  if (x?.[0] === 'stock') l.push(`Son service irait jusqu’à ${heure(a.finService)}`);
  if (a.genre === 'carte' && e.fin == null && !(x?.[0] === 'debut' && !x[1])) l.push('Pas assez d’informations pour estimer la fin');
  const p = e.produits?.filter((v) => v.prochaine).sort((v, w) => v.prochaine - w.prochaine)[0];
  if (p) l.push(`Prochain vers ${heure(p.prochaine)}`);
  if (a.genre === 'base' && a.taux) l.push(`${a.taux.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} par heure`);
  return l.join('. ');
}
function textesTemps(e, t) { // [état, gros texte, petite ligne]
  const { code, a } = e, nom = nomEtat(e);
  if (code === 'libre') return ['', doute() ? 'Sans doute libre' : 'Libre', ''];
  if (code === 'faim') return ['Bloqué', 'À nourrir', ''];
  if (code === 'verifier') return ['Terminé', 'À vérifier', ''];
  if (code === 'relancer') return [nom, 'À relancer', ''];
  if ((code === 'attente' || code === 'soins') && a.reste > 0) return [nom, minutes(a.reste), 'de travail en réserve'];
  if (code === 'attente' || code === 'soins') return ['', nom, ''];
  if (code === 'combat' || code === 'occupe') return ['', nom, 'Fin inconnue'];
  if (e.fin == null) return [nom, 'Fin inconnue', ''];
  const sur = e.sure && !doute();
  return [nom, duree(e.fin - t), `${a.genre === 'carte' ? 'Libre' : a.stockAvant ? 'Gisement vide' : 'Fini'} ${sur ? 'à' : 'vers'} ${heure(e.fin)}${sur ? '' : ', estimé'}`];
}

/* ---------- Trajet ---------- */
const ACTIFS = new Set(['route', 'file', 'recolte', 'retour', 'base', 'atelier', 'chantier', 'cuisine']);
const aPiste = (e) => ACTIFS.has(e.code) && e.p != null;
function piste(m, e) {
  const { a } = e, carte = a.genre === 'carte', r = propre(window.RESSOURCES, a.res);
  const [sorte, coul] = { cuisine: ['cooking', METIERS.cooking[1]], atelier: ['fonderie', BATS.smelter[4]], chantier: ['atelier', '#d9b32b'] }[a.genre] || [r?.metier || a.metier, r?.couleur || '#c5d6d9'];
  // Un symbole par unité, ou par groupe s'il y en a trop, là où elle sera obtenue. --e : place disponible pour chacun.
  const { xs } = C.reperes(a), place = Math.min(1, ...xs.slice(1).map((x, i) => x - xs[i]));
  return h('div', { class: 'piste', role: 'img', style: { '--e': place, '--b': carte && a.lieu ? biomeDe(a.lieu.biome)[1] : '#d9cdb8' } }, h('i'), h('b'),
    sym('village', '#fff', '', { '--x': 0 }), carte && sym('village', '#fff', '', { '--x': 1 }),
    xs.map((x) => {
      const s = sym(sorte, coul, 'fruit', { '--x': x });
      s.dataset.x = x;
      if (a.genre !== 'cuisine' || !/^[a-z0-9_]+$/.test(a.recette || '')) return s;
      // En cuisine, l'image du plat ; le symbole reste en secours.
      const i = h('img', { class: 'fruit plat', alt: '', referrerpolicy: 'no-referrer', style: { '--x': x }, src: `https://mokaonline.com/assets/recipes/${a.recette}.png` });
      i.dataset.x = x;
      i.onerror = () => { s.classList.toggle('reste-a-faire', i.classList.contains('reste-a-faire')); i.replaceWith(s); };
      return i;
    }), med(m));
}
function majPiste(d, e) {
  d.style.setProperty('--p', e.p.toFixed(4));
  d.setAttribute('aria-label', `${nomEtat(e)}, ${Math.round(e.p * 100)} % du parcours`);
  for (const s of d.querySelectorAll('.fruit')) s.classList.toggle('reste-a-faire', +s.dataset.x > e.p);
}

/* ---------- Métiers ---------- */
let ordre = 'dispo', signature = '', version = 0, rangees = new Map(), codesAvant = new Map();
const CLASSES = { libre: 'libre', verifier: 'termine', relancer: 'termine', faim: 'bloque' };
function ligne(m, e) {
  const x = {}, faim = m.faim >= C.FAIM_SIGNALEE && e.code !== 'faim';
  if (aPiste(e)) x.piste = piste(m, e);
  const par = x.piste ? C.reperes(e.a).par : 1;
  const texte = ACTIFS.has(e.code) ? h('small', { class: 'num' }, h('span', {}, x.q = h('span'), par > 1 ? `, un symbole = ${par} ${e.a.genre === 'cuisine' ? 'plats' : 'unités'}` : ''), x.etape = h('span')) : x.phrase = h('p');
  x.li = h('li', { class: `l ${CLASSES[e.code] || e.code}` }, med(m),
    h('div', {}, boutonNom(m), h('span', { class: 'quoi' }, ou(e, m)), faim && h('span', { class: 'quoi faim' }, `Affamé : faim ${m.faim} sur 100`)),
    h('div', { class: 'trajet' }, x.piste, texte),
    h('div', { class: 'quand' }, x.etat = h('span', { class: 'etat' }), x.reste = h('span', { class: 'reste' }), x.heure = h('small', { class: 'num' })));
  return x;
}
const etats = (t) => prep.mokas.map((m) => ({ m, e: C.etat(m, prep.activites.get(m.id), t) }));
function tic() {
  const t = maintenant(), tous = etats(t);
  const l = [...tous].sort(ordre === 'nom' ? (a, b) => a.m.nom.localeCompare(b.m.nom, 'fr') : C.comparer);
  const sig = `${version}|${doute()}|${l.map((x) => `${x.m.id}:${x.e.code}:${aPiste(x.e)}`).join()}`;
  if (sig !== signature) {
    signature = sig;
    rangees = new Map(l.map((x) => [x.m.id, ligne(x.m, x.e)]));
    refaire($('lignes'), l.map((x) => rangees.get(x.m.id).li));
    const finis = tous.filter((x) => ACTIFS.has(codesAvant.get(x.m.id)) && ['libre', 'verifier', 'relancer'].includes(x.e.code));
    if (finis.length) annoncer(`${enumerer(finis.map((x) => x.m.nom))} ${finis.length > 1 ? 'ont' : 'a'} fini`);
    codesAvant = new Map(tous.map((x) => [x.m.id, x.e.code]));
    postes(tous);
  }
  for (const { m, e } of l) {
    const x = rangees.get(m.id), [et, gros, petit] = textesTemps(e, t);
    x.li.classList.toggle('bientot', e.fin != null && e.fin - t < 10 * MIN);
    ecrire(x.etat, et); ecrire(x.reste, gros); ecrire(x.heure, petit);
    if (x.phrase) ecrire(x.phrase, phrase(m, e, t));
    else { ecrire(x.q, quantite(e)); ecrire(x.etape, etape(e)); }
    if (x.piste) majPiste(x.piste, e);
  }
  resume(tous);
  etatLecture(); bonus();
  if ($('detail').open) majFiche(tous.find((x) => x.m.id === fiche), t);
}
function resume(tous) {
  const noms = (l) => (l.length > 4 ? `${l.length} Mokas` : enumerer(l.map((x) => x.m.nom))), de = (code) => tous.filter((x) => x.e.code === code);
  const p = [];
  if (!prep.mokasConnus) p.push(attente != null && !muet() ? 'Lecture du jeu en cours…' : 'Tes Mokas n’ont pas encore été lus.');
  else if (!tous.length) p.push('Le jeu n’indique aucun Moka sur ton compte.');
  else {
    const libres = de('libre'), faim = de('faim'), faire = de('relancer'), voir = de('verifier'), suite = tous.filter((x) => x.e.fin != null).sort((a, b) => a.e.fin - b.e.fin)[0];
    p.push(libres.length ? `${noms(libres)} ${libres.length > 1 ? 'sont' : 'est'} ${doute() ? 'sans doute ' : ''}libre${libres.length > 1 ? 's' : ''}.` : 'Aucun Moka libre.');
    if (faire.length) p.push(`À relancer : ${noms(faire)}.`);
    if (voir.length) p.push(`À vérifier : ${noms(voir)}.`);
    if (faim.length) p.push(`À nourrir : ${noms(faim)}.`);
    if (suite) p.push(`Prochain disponible : ${suite.m.nom}, ${suite.e.sure && !doute() ? 'à' : 'vers'} ${heure(suite.e.fin)}.`);
  }
  resumeQui = p.join(' '); resumeTravail();
}
function postes(tous) {
  let libres = 0, total = 0;
  refaire($('postes'), prep.postes.map((b) => {
    const [nom, , metier, forme, coul] = batDe(b.code), vides = Math.max(0, (b.places ?? 0) - b.qui.length);
    libres += vides; total += b.places ?? 0;
    const dispo = metier && vides ? tous.filter((x) => C.estLibre(x.e) && x.m.metiers[metier]?.niv > 0).sort((x, y) => xpDe(y.m, metier) - xpDe(x.m, metier))[0]?.m : null;
    return h('article', { class: 'bat' }, h('header', {}, sym(forme, coul), h('div', {}, h('h3', {}, nom), b.niv != null && h('p', {}, `Niveau ${b.niv}${b.max ? ` sur ${b.max}` : ''}`))),
      h('ul', {}, b.qui.map((id) => { const m = prep.mokas.find((v) => v.id === id); return h('li', {}, med(m || { id, nom: '?', portrait: '' }), m ? m.nom : 'Moka inconnu'); }), Array.from({ length: vides }, () => h('li', {}, h('span', { class: 'vide' }), 'Libre'))),
      dispo && h('p', {}, `Libre pour y aller : ${dispo.nom}, ${metierDe(metier)[0]} niveau ${dispo.metiers[metier].niv}`));
  }));
  const flou = ['cultures', 'base'].some((p) => prep.manque(p) || prep.perimee.has(p)), s = libres > 1 ? 's' : '';
  ecrire($('postes-resume'), !prep.postes.length ? 'Pas encore lus dans le jeu.' : `${libres} poste${s} libre${s} sur ${total}${flou ? ', d’après une lecture incomplète ou ancienne' : ''}.`);
}
const etoile = () => sym('rare', '#ffc53d'), etroit = matchMedia('(max-width:700px)');
const codesMetiers = () => [...new Set([...C.METIERS, ...prep.mokas.flatMap((m) => Object.keys(m.metiers))])];
const xpDe = (m, c) => { const v = m.metiers[c]; return v ? v.niv * 1e7 + (v.xp ?? 0) : -1; };
const barre = (p, coul) => h('div', { class: 'barre', style: { '--c': coul } }, h('i', { style: { width: `${p * 100}%` } }));
const xpTexte = (v) => (v.xp == null ? '' : `${v.xp}${v.but ? ` / ${v.but}` : ''}`);
function niveaux() {
  const codes = codesMetiers(), connus = !prep.manque('base') || !prep.manque('cuisine');
  $('niveaux-vide').hidden = connus; $('niveaux').hidden = $('leg-niveaux').hidden = !connus || !prep.mokas.length;
  $('niveaux').style.setProperty('--nb', codes.length);
  const premier = Object.fromEntries(codes.map((c) => [c, prep.mokas.filter((m) => m.metiers[c]?.niv > 0).sort((a, b) => xpDe(b, c) - xpDe(a, c))[0]]));
  refaire($('niveaux'), [
    h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, h('th', { role: 'columnheader', scope: 'col' }, 'Moka'), codes.map((c) => h('th', { role: 'columnheader', scope: 'col' }, h('span', {}, sym(c, metierDe(c)[1]), metierDe(c)[0]))))),
    h('tbody', { role: 'rowgroup' }, prep.mokas.map((m) => h('tr', { role: 'row' }, h('th', { role: 'rowheader', scope: 'row' }, h('span', { class: 'qui' }, med(m, 'petit'), boutonNom(m))),
      codes.map((c) => {
        const v = m.metiers[c], lab = h('span', { class: 'lab', 'aria-hidden': 'true' }, metierDe(c)[0]);
        if (!v) return h('td', { role: 'cell' }, lab, h('span', { class: 'rien' }, '–', h('span', { class: 'vh' }, 'Aucune donnée')));
        const top = premier[c] === m;
        return h('td', { role: 'cell' }, lab, h('span', { class: 'niv' }, `${etroit.matches ? 'Niv.' : 'Niveau'} ${v.niv}`, top && etoile(), top && h('span', { class: 'vh' }, 'le meilleur')),
          v.p != null && barre(v.p, metierDe(c)[1]), h('span', { class: 'xp num' }, xpTexte(v), v.xp != null && !etroit.matches && ' XP'));
      })))),
  ]);
}
$('leg-niveaux').append(etoile(), 'Le plus avancé dans ce métier. Sous la barre : son XP et le prochain palier, s’il est connu.');

/* ---------- Mokas ---------- */
const plusHaute = (m) => { const max = Math.max(...STATS.map(([k]) => m.stats[k] ?? -1)); return (k) => m.stats[k] != null && m.stats[k] === max; };
const TRIS = {
  nom: ['Nom', (m) => m.nom], niv: ['Niveau', (m) => m.niv ?? -1], role: ['Rôle', (m) => m.role[0]],
  ...Object.fromEntries(STATS.map(([k, n]) => [k, [n, (m) => m.stats[k] ?? -1]])),
  pts: ['Points à dépenser', (m) => m.pts], faim: ['Faim', (m) => m.faim ?? -1],
  metier: ['Meilleur métier', (m) => Math.max(-1, ...Object.keys(m.metiers).map((c) => xpDe(m, c)))],
  ...Object.fromEntries(Object.entries(METIERS).map(([c, [n]]) => [c, [`Métier : ${n}`, (m) => xpDe(m, c)]])),
};
const TEXTE = new Set(['nom', 'role']);
let tri = 'niv', sens = -1;
for (const [k, [n]] of Object.entries(TRIS)) $('tri').append(h('option', { value: k }, n));
function trier(k, s) { sens = s ?? (tri === k ? -sens : TEXTE.has(k) ? 1 : -1); tri = k; mokas(); }
function mokas() {
  const val = TRIS[tri][1];
  const l = [...prep.mokas].sort((a, b) => { const x = val(a), y = val(b); if (METIERS[tri] && (x < 0) !== (y < 0)) return x < 0 ? 1 : -1; return (typeof x === 'string' ? x.localeCompare(y, 'fr') : x - y) * sens || a.nom.localeCompare(b.nom, 'fr'); });
  $('tri').value = tri;
  $('sens').textContent = TEXTE.has(tri) ? (sens > 0 ? 'De A à Z' : 'De Z à A') : sens < 0 ? 'Du plus haut' : 'Du plus bas';
  $('sens').setAttribute('aria-label', `Ordre : ${$('sens').textContent}. Inverser`);
  const riches = prep.mokas.filter((m) => m.pts > 0).sort((a, b) => b.pts - a.pts), somme = riches.reduce((s, m) => s + m.pts, 0);
  $('apoints').hidden = !riches.length;
  refaire($('apoints'), [h('strong', {}, `${somme} point${somme > 1 ? 's' : ''} de stats à dépenser`), ...riches.map((m) => h('button', { type: 'button', 'aria-haspopup': 'dialog', 'data-f': `pts:${m.id}`, onclick: () => ouvrir(m.id) }, `${m.nom} : ${m.pts}`))]);
  if (!l.length) { refaire($('liste-mokas'), [h('p', {}, prep.mokasConnus ? 'Le jeu n’indique aucun Moka sur ton compte.' : 'Tes Mokas n’ont pas encore été lus.')]); return; }
  const cm = METIERS[tri] ? tri : null;
  const cols = [['niv', 'Niv.', 'n'], ...STATS.map(([k, , court]) => [k, court, 'n']), ['pts', 'Points', 'n c-pts'], ['faim', 'Faim', 'n'], [cm || 'metier', 'Métier', 'c-metier']];
  const tete = (k, court, cls = '') => h('th', { role: 'columnheader', scope: 'col', class: `${cls} ${tri === k ? 'tri' : ''}`, 'aria-sort': tri === k ? (sens < 0 ? 'descending' : 'ascending') : null },
    h('button', { type: 'button', 'data-f': `tri:${k}`, title: `Trier par ${TRIS[k][0].toLowerCase()}`, onclick: () => trier(k) }, court));
  const corps = l.map((m) => {
    const fort = plusHaute(m);
    const cell = ([k, court, cls]) => {
      let v = nb(k in m.stats ? m.stats[k] : m[k]);
      if (k === 'pts') v = m.pts ? h('span', { class: 'pts' }, S(m.pts), h('span', { class: 'vh' }, ' points à dépenser')) : h('span', { class: 'rien' }, '0');
      if (k === 'faim' && m.faim >= C.FAIM_SIGNALEE) v = h('span', { class: 'faim' }, v);
      if (cls === 'c-metier') { const c = cm || Object.keys(m.metiers).sort((a, b) => xpDe(m, b) - xpDe(m, a))[0]; v = m.metiers[c] ? `${metierDe(c)[0]} ${m.metiers[c].niv}` : '–'; }
      return h('td', { role: 'cell', class: `${cls} ${tri === k ? 'tri' : ''} ${fort(k) ? 'haut' : ''}` }, h('span', { class: 'lab' }, court), v);
    };
    return h('tr', { role: 'row', onclick: (ev) => { if (!ev.target.closest('button')) ouvrir(m.id); } },
      h('th', { role: 'rowheader', scope: 'row', class: tri === 'nom' ? 'tri' : '' }, h('span', { class: 'qui' }, med(m), h('span', {}, boutonNom(m), h('span', { class: 'type' }, m.role[0])))),
      cols.map(cell));
  });
  refaire($('liste-mokas'), [h('table', { role: 'table', class: 'table-mokas', 'aria-labelledby': 't-mokas' },
    h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, tete('nom', 'Moka'), cols.map((c) => tete(...c)))), h('tbody', { role: 'rowgroup' }, corps))]);
}

/* ---------- Fiche ---------- */
let fiche = null, vif = null;
function remplirFiche(m) {
  const [t, pourquoi] = m.role, fort = plusHaute(m), max = (k) => Math.max(1, ...prep.mokas.map((x) => x.stats[k] ?? 0));
  vif = null;
  refaire($('detail'), [
    h('div', { class: 'haut-fiche' }, med(m, 'grand'), h('div', {}, h('h2', { id: 'd-nom' }, m.nom), h('p', {}, `Niveau ${nb(m.niv)}, ${t.toLowerCase()}`), h('p', { class: 'note' }, [m.cat && `Moka ${m.cat}`, m.faim != null && `faim ${m.faim} sur 100`].filter(Boolean).join(', ')))),
    h('button', { type: 'button', class: 'fermer', 'data-f': 'fermer', onclick: () => $('detail').close() }, 'Fermer'),
    h('p', { class: 'gestes-fiche' }, h('a', { class: 'btn p', href: '#opti', 'data-f': 'fiche:conseils', onclick: () => window.OptiDonnees?.choisir(m.id) }, 'Voir ses conseils'), AVEC_FILE && h('a', { class: 'btn', href: '#file', 'data-f': 'fiche:file', onclick: () => preparerTravail(m.id) }, 'Préparer un travail')),
    m.pts > 0 ? h('p', { class: 'depenser' }, h('span', { class: 'pts' }, S(m.pts)), ` point${m.pts > 1 ? 's' : ''} de stats à dépenser dans le jeu`) : '',
    h('section', { id: 'd-act' }),
    h('section', {}, h('h3', {}, 'Stats'), STATS.map(([k, n]) => h('div', { class: `stat ${fort(k) ? 'fort' : ''}` }, h('span', {}, n), barre((m.stats[k] ?? 0) / max(k), '#5b8ea0'), h('b', {}, nb(m.stats[k])))),
      h('p', { class: 'note' }, 'Une barre pleine : la plus haute de ton équipe. Équipement non compté.')),
    h('section', {}, h('h3', {}, `Rôle : ${t.toLowerCase()}`), h('p', {}, pourquoi)),
    h('section', {}, h('h3', {}, 'Métiers'), codesMetiers().map((c) => {
      const v = m.metiers[c], [n, coul] = metierDe(c);
      return h('div', { class: 'metier' }, sym(c, coul), h('span', {}, n, v ? ` ${v.niv}` : ''), v?.p != null ? barre(v.p, coul) : h('span', { class: 'rien' }, v ? 'Palier suivant inconnu' : '–'), h('span', { class: 'xp num' }, v && v.xp != null ? `${xpTexte(v)} XP` : ''));
    })),
  ]);
}
function ouvrir(id) {
  const m = prep.mokas.find((v) => v.id === id);
  if (!m) return;
  fiche = id;
  remplirFiche(m);
  $('detail').showModal(); $('detail').scrollTop = 0;
  tic();
}
function majFiche(x, t) {
  if (!x) { $('detail').close(); return; }
  const { m, e } = x, s = $('d-act'), [, gros, petit] = textesTemps(e, t), cle = `${e.code}:${aPiste(e)}`;
  if (vif?.cle !== cle) {
    vif = { cle };
    refaire(s, [h('h3', {}, 'En ce moment'), h('div', { class: 'maintenant' }, h('div', {}, vif.etat = h('span', { class: 'etat' }), h('span', { class: 'note quoi' }, ou(e, m))), h('div', {}, vif.reste = h('span', { class: 'reste' }), vif.heure = h('span', { class: 'note num' }))),
      aPiste(e) ? vif.piste = piste(m, e) : '', vif.q = h('p', { class: 'note num', style: { 'margin-top': '8px' } })]);
  }
  const nom = nomEtat(e);
  ecrire(vif.etat, nom); ecrire(vif.reste, ['libre', 'verifier', 'faim'].includes(e.code) || gros === nom ? '' : gros); ecrire(vif.heure, petit);
  ecrire(vif.q, ACTIFS.has(e.code) ? [quantite(e), etape(e)].filter(Boolean).join('. ') : phrase(m, e, t));
  if (vif.piste) majPiste(vif.piste, e);
}
$('detail').addEventListener('click', (ev) => { if (ev.target === $('detail')) { const r = $('detail').getBoundingClientRect(); if (ev.clientX < r.left || ev.clientY < r.top || ev.clientX > r.right || ev.clientY > r.bottom) $('detail').close(); } });

/* ---------- Menu et démarrage ---------- */
// Les trois vues des objets partagent un écran ; les anciennes adresses restent valables.
const TRAVAIL = { metiers: 'En cours', file: 'File de travail', gisements: 'Prérequis des gisements', base: 'Base et métiers' };
const BLOCS = { file: 'metiers', gisements: 'metiers', base: 'metiers', sac: 'inventaire', trouver: 'inventaire', marche: 'inventaire' }, ANCIENNES = { inventaire: 'sac' };
function aller(depuisMenu) {
  const cle = location.hash.slice(1), vraie = propre(ANCIENNES, cle) || cle, v = vraie !== 'carte' && propre(VUES, vraie) ? vraie : 'accueil', bloc = propre(BLOCS, v) || v;
  if (vraie !== cle) history.replaceState(null, '', `#${vraie}`);
  if ($('detail').open) $('detail').close();
  marquerMenu(v);
  for (const e of document.querySelectorAll('main > [id^="v-"]')) e.hidden = e.id !== `v-${bloc}`;
  bonus(v);
  if (bloc === 'metiers') { for (const e of document.querySelectorAll('#v-metiers > [data-vue]')) e.hidden = e.dataset.vue !== v; ecrire($('t-qui'), TRAVAIL[v]); resumeTravail(); }
  document.title = `${VUES[v][0]}, Carte Moka`;
  scrollTo(0, 0);
  if (depuisMenu) { document.querySelector(`#v-${bloc} h1`)?.focus({ preventScroll: true }); }
}
let resumeQui = '';
const resumeTravail = () => ecrire($('resume'), { file: $('file-panneau')?.dataset.resume, gisements: $('prerequis').dataset.resume, base: 'Qui occupe les bâtiments, et les niveaux de métier.' }[location.hash.slice(1)] ?? resumeQui);
// Âge d'une lecture, le même partout. Une première lecture ratée n'a pas de date.
const preparerTravail = (id) => { if (!AVEC_FILE) return; $('f-qui').value = id; $('f-qui').onchange?.(); };
function direAge(le, erreur) {
  if (!le) return erreur ? 'Lecture ratée : ouvre le jeu et connecte-toi.' : 'Pas encore lu';
  const s = Math.max(0, (Date.now() - le) / 1000), t = s < 60 ? 'à l’instant' : s < 86400 ? `il y a ${minutes(s * 1000)}` : `le ${new Date(le).toLocaleDateString('fr-FR')}`;
  return erreur === 'session' ? 'Session expirée, reconnecte-toi au jeu.' : erreur ? `Lecture ratée. Dernière : ${t}` : `Lu ${t}`;
}
const ATTENTE_JEU = 'Pas encore lu. Ouvre le jeu et connecte-toi. Toujours rien ? Mets l’extension à jour.';
let minuteur;
function annoncer(s, annuler) {
  clearTimeout(minuteur);
  $('annonce').replaceChildren(s, annuler ? h('button', { type: 'button', onclick: () => { $('annonce').replaceChildren(); annuler(); } }, 'Annuler') : '');
  minuteur = setTimeout(() => $('annonce').replaceChildren(), annuler ? 10000 : 6000);
}
// Nouvelles données : tout redessiner, sans perdre la fiche ouverte ni sa position.
function afficher() {
  version++;
  niveaux(); mokas();
  if ($('detail').open) { const m = prep.mokas.find((v) => v.id === fiche), y = $('detail').scrollTop; if (m) { remplirFiche(m); $('detail').scrollTop = y; } }
  tic();
}
for (const b of document.querySelectorAll('[data-ordre]')) b.onclick = () => { ordre = b.dataset.ordre; document.querySelectorAll('[data-ordre]').forEach((x) => x.setAttribute('aria-pressed', x === b)); tic(); };
$('tri').onchange = () => trier($('tri').value, TEXTE.has($('tri').value) ? 1 : -1);
$('sens').onclick = () => trier(tri);
$('actualiser').onclick = () => {
  if (contact === 'ok' && eq && !eq.manques.length && Date.now() - eq.le < 10000) { annoncer('Déjà à jour. Le jeu est relu au plus toutes les 10 secondes.'); return; }
  manuel = true; demander(); tic();
};
etroit.addEventListener('change', niveaux);
addEventListener('hashchange', () => aller(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { demander(); tic(); } });
aller();
try { const g = JSON.parse(localStorage.getItem(CLE)); if (g) recevoir(g.equipe, g.portraits); } catch { /* copie illisible : attendre le jeu */ }
afficher();
demander();
setInterval(tic, 1000);
setInterval(demander, MIN);
for (const b of document.querySelectorAll('.relire-equipe')) b.onclick = () => $('actualiser').click();
