'use strict';
// Le mur des découvertes : qui a apporté quoi. Joueurs dans data/decouvreurs.js, noms des choses dans les autres fichiers de données.
(() => {
  const mur = document.getElementById('mur'), c = window.COMMUN, l = window.DECOUVREURS || [];
  if (!mur || !c || !l.length) return;
  const e = (t, x = {}, ...enfants) => { const n = Object.assign(document.createElement(t), x); n.append(...enfants.filter((y) => y)); return n; };
  const GENRES = [['butin', 'butin', 'butins'], ['recette', 'recette', 'recettes'], ['rune', 'rune', 'runes'], ['monstre', 'monstre', 'monstres'], ['quete', 'quête', 'quêtes'], ['zaap', 'zaap', 'zaaps'], ['village', 'village', 'villages'], ['pnj', 'personnage', 'personnages'], ['prerequis', 'condition de récolte', 'conditions de récolte'], ['equipement', 'équipement', 'équipements'], ['lieu', 'monstre dans un nouveau biome', 'monstres dans un nouveau biome']];
  const TOUT = { butin: c.bestiaire.flatMap((p) => p.butin).filter(Boolean).length, recette: c.recettes.length, rune: c.runes.length, monstre: c.bestiaire.length, quete: Object.keys(c.gains).length, zaap: c.lieux.zaaps.length, village: c.lieux.villages.length, pnj: c.lieux.pnj.length, prerequis: Object.keys(c.prerequis).length };
  const nom = (id) => window.MONSTRES?.[id] || window.RESSOURCES?.[id]?.nom || window.OBJETS?.[id] || id.replace(/_/g, ' '), cases = new Map((window.CARTE?.cells || []).map((x) => [x.id, x]));
  const compter = (j) => { const n = {}; for (const a of j.apports || []) { const g = a.split(':')[0]; n[g] = (n[g] || 0) + 1; } return n; };
  function dire(a) {
    const [quoi, ...reste] = a.split(':'), x = reste.at(-1), k = cases.get(x);
    if (k) return e('a', { href: `index.html#${k.c.map(Math.round).join(',')}` }, `${quoi === 'zaap' ? 'un zaap' : quoi === 'village' ? 'un village' : 'un lieu'} (${window.BIOMES[k.b][0]})`);
    return quoi === 'butin' ? `${nom(x)} sur ${nom(reste[0])}` : quoi === 'lieu' ? `${nom(x)} (${window.BIOMES[reste[0]]?.[0] || reste[0]})` : quoi === 'rune' ? `la rune ${nom(x)}` : nom(x);
  }
  const autres = l.filter((j) => !j.createur), pris = compter({ apports: autres.flatMap((j) => j.apports) });
  const nombres = (j) => (j.createur ? Object.fromEntries(Object.entries(TOUT).map(([g, n]) => [g, n - (pris[g] || 0)])) : compter(j)), total = (j) => Object.values(nombres(j)).reduce((s, n) => s + n, 0);
  const jour = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  function carte(j) {
    const n = nombres(j), derniers = (j.apports || []).slice(-6), plus = (j.apports || []).length - derniers.length;
    return e('li', {}, e('h3', {}, j.nom || j.alias || 'Quelqu’un qui préfère rester discret'), e('p', { className: 'role' }, j.createur ? (j.nom ? 'A créé le site et exploré le premier' : 'A exploré le premier') : `Dernier envoi le ${jour(j.le)}`),
      e('dl', {}, ...GENRES.filter(([g]) => n[g] > 0).map(([g, un, des]) => e('div', {}, e('dt', {}, n[g] > 1 ? des : un), e('dd', {}, String(n[g]))))),
      derniers.length && e('p', { className: 'trouve' }, 'A trouvé : ', ...derniers.flatMap((a, i) => [i && ', ', dire(a)]), plus ? `, et ${plus} autres` : '', '.'));
  }
  mur.replaceChildren(e('h2', { id: 'mur-titre' }, 'Le mur des découvertes'), e('p', {}, 'Tout ce que tu lis ici, c’est grâce à eux. Envoie ton fichier pour les rejoindre.'),
    e('ul', { className: 'mur' }, ...[...l.filter((j) => j.createur), ...autres.sort((a, b) => total(b) - total(a))].map(carte)));
  if (location.hash === '#mur') mur.scrollIntoView();
})();
