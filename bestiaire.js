'use strict';
// Écran Bestiaire. L'extension lit le livre du jeu (bestiaire.js de son côté) ; les biomes viennent de la carte. Utilise les outils d'equipe.js.
(() => {
  const CLE_B = 'carte-moka-bestiaire', { TYPES, stat, nomObjet, sansAccent, image } = window.Objets;
  let livre = null, filtre = 'tous', demande = 0, contactB = false;
  const nomMonstreB = (p) => propre(window.MONSTRES, p.id) || propre(window.MONSTRES_RARES, p.id) || propre({ armored_sheep: 'Mouton Maillé' }, p.id) || p.nom || lisible(p.id) || 'Monstre inconnu';

  // Le Mouton noir se cache dans les groupes de Moutons Maudits.
  const CACHE_DANS = { black_sheep: 'cursed_sheep' };
  // Mêmes règles que la carte : biomes propres au monstre, sinon ceux de tous les autres, plus ce que tu as croisé.
  function lieux(id) {
    let vus = {};
    try { vus = JSON.parse(localStorage.getItem('carte-moka-v1'))?.faune || {}; } catch { /* pas de carte ici */ }
    const biomes = Object.keys(window.BIOMES).filter((b) => (window.FAUNE[b] || window.FAUNE_PAR_DEFAUT).includes(id) || (b === window.BIOME_BERGER && id === 'pasture_shepherd') || vus[b]?.[id]);
    const n = biomes.map((b) => vus[b]?.[id]).filter(Array.isArray);
    return { biomes, niveaux: n.length ? [Math.min(...n.map((x) => x[0])), Math.max(...n.map((x) => x[1]))] : null };
  }
  function nettoyer(b) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.pages)) return null;
    const pages = b.pages.filter((p) => p && typeof p === 'object').map((p) => ({ ...p, id: typeof p.id === 'string' ? p.id : '', butin: Array.isArray(p.butin) ? p.butin.map((o) => (o && typeof o.id === 'string' ? o : null)) : [] }));
    return { le: Number(b.le) || 0, erreur: b.erreur || null, pages, usages: b.usages && typeof b.usages === 'object' ? b.usages : {}, stocks: b.stocks && typeof b.stocks === 'object' ? b.stocks : {} };
  }
  // Ce qu'on peut dire d'un objet : à quoi il sert, combien on en a, ses effets.
  function details(o) {
    const l = [], f = o.fiche;
    if (o.genre === 'resource' || !f) {
      const n = Number(propre(livre.stocks, o.id)) || 0, u = propre(livre.usages, o.id);
      l.push(h('small', {}, 'Dans ton sac : ', h('b', {}, S(n))));
      if (Array.isArray(u) && u.length) l.push(h('small', { title: u.map(([, q, nb]) => `${nomObjet({ id: q })} : ${nb}`).join('\n') }, `Sert à faire : ${enumerer(u.slice(0, 3).map(([, q, nb]) => `${nomObjet({ id: q })} (${nb})`))}${u.length > 3 ? `, et ${u.length - 3} autre${u.length > 4 ? 's' : ''}` : ''}`));
    } else {
      l.push(h('small', {}, [o.genre === 'rune' ? `Rune ${propre(TYPES, f.type) || ''}`.trim() : propre(TYPES, f.type) || 'Équipement', f.niveau > 1 ? `niveau ${f.niveau}` : ''].filter(Boolean).join(', ')));
      if (f.stats?.length) l.push(h('small', {}, f.stats.map(([s, a, b]) => `${stat(s)} ${a} à ${b}`).join(', ')));
      if (o.genre === 'rune' && f.prerequis?.length) l.push(h('small', {}, `Demande ${enumerer(f.prerequis.map(([s, n]) => `${n} en ${stat(s)}`))}`));
    }
    return l;
  }
  function carteMonstre(p, q) {
    const hote = propre(CACHE_DANS, p.id), trouves = p.butin.filter(Boolean), caches = p.butin.length - trouves.length, { biomes, niveaux: n } = lieux(hote || p.id), nom = nomMonstreB(p);
    const niv = n && !hote ? (n[0] === n[1] ? `niveau ${n[0]}` : `niveaux ${n[0]} à ${n[1]}`) : p.niveau ? `vaincu jusqu’au niveau ${p.niveau}` : '';
    const ou = hote ? h('a', { href: `index.html#monstre=${hote}` }, 'Parmi les Moutons Maudits') : biomes.length ? h('a', { href: `index.html#monstre=${p.id}` }, biomes.length > 2 ? `${biomes.length} biomes` : enumerer(biomes.map((b) => window.BIOMES[b][0]))) : 'Lieu pas encore connu';
    const teinte = biomes.length && biomes.length < 5 ? window.BIOMES[biomes[0]][1] : '#d9cdb8';
    return h('li', { class: `monstre ${caches ? '' : 'complet'}` }, h('span', { class: 'trogne', style: { '--c': teinte } }, image(p.image, nom, 'trogne')),
      h('div', { class: 'infos' }, h('h2', {}, nom), h('p', {}, ou, niv && `, ${niv}`),
        h('p', {}, p.battus ? `${p.battus} éliminé${p.battus > 1 ? 's' : ''}` : 'Jamais battu'),
        p.butin.length ? h('div', { class: 'compte' }, `${trouves.length} sur ${p.butin.length}`, h('div', { class: 'barre', style: { '--c': caches ? '#5b8ea0' : '#2f9e5b' } }, h('i', { style: { width: `${(trouves.length / p.butin.length) * 100}%` } }))) : ''),
      h('ul', { class: 'butin', 'aria-label': `Butin de ${nom}` }, trouves.map((o) => { const m = nomObjet(o); return h('li', { class: q && sansAccent(m).includes(q) ? 'trouve-q' : '' }, image(o.genre === 'rune' ? window.Objets.imageRune(o) : o.image, m), h('div', {}, h('strong', {}, m), details(o))); }),
        caches ? h('li', { class: 'cache' }, `${caches} objet${caches > 1 ? 's' : ''} à découvrir`) : ''));
  }
  function afficherLivre() {
    if (!livre) {
      ecrire($('b-resume'), ATTENTE_JEU);
      ecrire($('b-age'), ''); $('b-note').hidden = true; $('b-liste').replaceChildren();
      return;
    }
    const total = livre.pages.reduce((s, p) => s + p.butin.length, 0), eus = livre.pages.reduce((s, p) => s + p.butin.filter(Boolean).length, 0), battus = livre.pages.filter((p) => p.victoires > 0).length;
    ecrire($('b-resume'), `${battus} monstres battus sur ${livre.pages.length}, ${eus} objets trouvés sur ${total}.`);
    $('b-note').hidden = false;
    const q = sansAccent($('b-q').value.trim()), reste = (p) => p.butin.filter((o) => !o).length, part = (p) => (p.butin.length ? 1 - reste(p) / p.butin.length : 1);
    const TRI = { rang: (a, b) => a.rang - b.rang, reste: (a, b) => part(a) - part(b) || reste(b) - reste(a), nom: (a, b) => nomMonstreB(a).localeCompare(nomMonstreB(b), 'fr'), victoires: (a, b) => b.battus - a.battus };
    const l = livre.pages.filter((p) => (filtre === 'tous' || (filtre === 'reste') === reste(p) > 0) && (!q || [nomMonstreB(p), ...p.butin.filter(Boolean).map(nomObjet), ...lieux(p.id).biomes.map((b) => window.BIOMES[b][0])].some((x) => sansAccent(x).includes(q)))).sort(TRI[$('b-tri').value]);
    $('b-liste').replaceChildren(...(l.length ? l.map((p) => carteMonstre(p, q)) : [h('li', { class: 'note' }, 'Aucun monstre ne correspond.')]));
    age();
  }
  function age() {
    if (!livre) return;
    ecrire($('b-age'), direAge(livre.le, livre.erreur));
  }
  const visibleB = () => location.hash === '#bestiaire' && !document.hidden;
  function demanderLivre(force) {
    if (!visibleB() || (!force && Date.now() - demande < 5 * MIN)) return;
    demande = Date.now();
    window.postMessage({ type: 'moka-bestiaire-demande' }, location.origin);
  }
  function recevoirLivre(b, garder) {
    const v = nettoyer(b);
    if (!v || (livre && v.le < livre.le)) return;
    livre = v;
    if (garder) try { localStorage.setItem(CLE_B, JSON.stringify(b)); } catch { /* copie facultative */ }
    afficherLivre();
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-bestiaire') return;
    contactB = true;
    if (e.data.bestiaire) recevoirLivre(e.data.bestiaire, true); else if (!livre) afficherLivre();
  });
  for (const b of document.querySelectorAll('[data-b-filtre]')) b.onclick = () => { filtre = b.dataset.bFiltre; document.querySelectorAll('[data-b-filtre]').forEach((x) => x.setAttribute('aria-pressed', x === b)); afficherLivre(); };
  $('b-q').oninput = $('b-tri').onchange = afficherLivre;
  $('b-actualiser').onclick = () => { demanderLivre(true); annoncer(livre && Date.now() - livre.le < MIN ? 'Déjà à jour. Le livre est relu au plus une fois par minute.' : 'Lecture du bestiaire demandée au jeu.'); };
  addEventListener('hashchange', () => demanderLivre());
  document.addEventListener('visibilitychange', () => demanderLivre());
  setInterval(() => { age(); demanderLivre(); }, 15000);
  try { localStorage.removeItem('carte-moka-spoiler'); recevoirLivre(JSON.parse(localStorage.getItem(CLE_B))); } catch { /* pas de copie */ }
  afficherLivre();
  for (const ms of [0, 1500]) setTimeout(() => { if (!contactB) { demande = 0; demanderLivre(); } }, ms);
})();
