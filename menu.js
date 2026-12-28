'use strict';
// Barre de menu, la même sur toutes les pages. Chaque page contient <nav id="menu" aria-label="Menu du site"></nav>.
// VUES : chaque écran, par son adresse (#nom). GROUPES : les six entrées du menu et leurs sous-onglets.
const VUES = {
  accueil: ['Accueil'], carte: ['Carte'], metiers: ['En cours'], gisements: ['Prérequis'], base: ['Base'], mokas: ['Équipe'], opti: ['Conseils'], builds: ['Builds'],
  sac: ['Sac'], ateliers: ['Recettes'], trouver: ['À trouver'], marche: ['Marché'], quetes: ['Quêtes'], bestiaire: ['Bestiaire'],
};
const GROUPES = {
  accueil: ['Accueil', 'village', '#f0b9a4', ['accueil']],
  carte: ['Carte', 'zaap', '#5b86f0', ['carte']],
  travail: ['Travail', 'mining', '#8fe0f5', ['metiers', 'base', 'gisements']],
  mokas: ['Mokas', 'pnj', '#f0b9a4', ['mokas', 'opti', 'builds']],
  objets: ['Objets', 'sac', '#e0a458', ['sac', 'ateliers', 'trouver', 'marche']],
  journal: ['Journal', 'parchemin', '#ecd58a', ['quetes', 'bestiaire']],
};
// La file de travail n'existe que dans la version perso : les autres écrans demandent ici s'ils peuvent y renvoyer.
const AVEC_FILE = 'file' in VUES;
const groupeDe = (v) => Object.keys(GROUPES).find((g) => GROUPES[g][3].includes(v));
const adresse = (v) => (v === 'carte' ? 'index.html' : `equipe.html#${v}`);
// Dernier sous-onglet ouvert dans chaque entrée, pour y revenir en un clic.
const DERNIERS = (() => { try { const d = JSON.parse(sessionStorage.getItem('moka-onglets')); return d && typeof d === 'object' ? d : {}; } catch { return {}; } })();
// Écrans vides sans l'extension. Tant que le jeu n'a jamais été lu ici, ceux qui marchent sans elle passent devant.
const BESOIN_EXT = new Set(['metiers', 'file', 'base', 'mokas', 'opti', 'sac', 'marche']);
const jamaisLu = () => { try { return !localStorage.getItem('carte-moka-equipe'); } catch { return true; } };
const ecransDe = (g) => { const l = GROUPES[g]?.[3] || []; return jamaisLu() ? [...l].sort((a, b) => BESOIN_EXT.has(a) - BESOIN_EXT.has(b)) : l; };
function marquerMenu(ecran) {
  const g = groupeDe(ecran);
  if (g) { DERNIERS[g] = ecran; try { sessionStorage.setItem('moka-onglets', JSON.stringify(DERNIERS)); } catch { /* simple confort */ } }
  for (const a of document.querySelectorAll('#menu a')) {
    if (a.dataset.groupe === g) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    const l = ecransDe(a.dataset.groupe), d = DERNIERS[a.dataset.groupe]; a.href = adresse(l.includes(d) && !(jamaisLu() && BESOIN_EXT.has(d)) ? d : l[0]);
  }
  const sous = document.getElementById('sousmenu');
  if (!sous) return;
  const l = ecransDe(g), seul = jamaisLu();
  sous.hidden = l.length < 2;
  const intro = document.createElement('span');
  intro.textContent = `Dans ${GROUPES[g]?.[0]} :`;
  sous.replaceChildren(intro, ...l.map((v) => {
    const a = document.createElement('a');
    a.href = adresse(v); a.textContent = VUES[v][0];
    if (seul && BESOIN_EXT.has(v)) { const s = document.createElement('small'); s.textContent = 'avec l’extension'; a.append(s); a.className = 'ext'; }
    if (v === ecran) a.setAttribute('aria-current', 'page');
    return a;
  }));
}
(() => {
  const FORMES_MENU = {
    village: ['M12 2l10 9h-3v11H5V11H2z', 'M10 22v-7h4v7'],
    zaap: ['M2 22V11a10 10 0 0 1 20 0v11h-6V11a4 4 0 0 0-8 0v11z', ''],
    mining: ['M7 3h10l5 7-10 12L2 10z', 'M2 10h20M8 10l4 11 4-11'],
    pnj: ['M12 1.5a5 5 0 1 1-.01 0zM3 22c0-6 4-9 9-9s9 3 9 9z', ''],
    rare: ['M12 1l3.2 7.3 7.8.7-5.9 5.3L18.8 22 12 18l-6.8 4 1.7-7.7L1 9l7.8-.7z', ''],
    bouclier: ['M12 1.500l9 3.200v6.800c0 5.500-3.700 9.500-9 11.500-5.300-2-9-6-9-11.500V4.700z', 'M12 5v14M7 10h10'],
    patte: ['M12 11c4 0 7 4 7 7.5 0 5-4 3-7 3s-7 2-7-3C5 15 8 11 12 11zM4 6a2.2 2.7 0 1 0 .01 0zM9 1.5a2.2 2.7 0 1 0 .01 0zM15 1.5a2.2 2.7 0 1 0 .01 0zM20 6a2.2 2.7 0 1 0 .01 0z', ''],
    parchemin: ['M6 2h14v15c0 3-1 5-4 5H5c-2 0-3-1.500-3-3.500V16h4z', 'M10 7h6M10 11h6M6 16h9v3'],
    sac: ['M8 7V5a4 4 0 0 1 8 0v2h2c3 3 4 6 4 9 0 4-3 6-6 6H8c-3 0-6-2-6-6 0-3 1-6 4-9z', 'M8 7h8M8 14h8'],
    atelier: ['M1 6h5v-2h16c0 5-4 6-7 7v5l4 3v3H5v-3l4-3v-5C5 11 2 10 1 6z', ''],
  };
  const NS = 'http://www.w3.org/2000/svg', liste = document.createElement('ul');
  for (const [cle, [nom, code, couleur]] of Object.entries(GROUPES)) {
    const svg = document.createElementNS(NS, 'svg'), a = document.createElement('a'), li = document.createElement('li');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    const [forme, reflet] = FORMES_MENU[code];
    for (const [cls, d] of [['halo', forme], ['forme', forme], ['reflet', reflet]]) {
      if (!d) continue;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', cls); p.setAttribute('d', d);
      if (cls === 'forme') p.style.fill = couleur;
      svg.append(p);
    }
    a.dataset.groupe = cle;
    a.append(svg, nom); li.append(a); liste.append(li);
  }
  document.getElementById('menu').append(liste);
  marquerMenu('carte'); // equipe.js choisit ensuite son propre écran
})();
