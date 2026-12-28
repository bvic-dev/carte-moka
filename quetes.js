'use strict';
// Écran Quêtes : ce qu'il reste à faire, les quêtes d'histoire, les chroniques de guilde et l'historique. Calculs dans quetes-calcul.js. Rien n'est envoyé au jeu.
(() => {
  const Q = window.QuetesCalcul, CLE_Q = 'carte-moka-quetes', { nomObjet, image, imageRune } = window.Objets;
  const HISTOIRE = window.QUETES_HISTOIRE, cellules = new Map((window.CARTE?.cells || []).map((c) => [c.id, c])), BIOMES_JEU = [...new Set((window.CARTE?.cells || []).map((c) => c.b))];
  // Où avancer, selon l'objectif.
  const OU = { rune_recipes: ['equipe.html#ateliers', 'Voir les recettes'], meal_recipes: ['equipe.html#ateliers', 'Voir les recettes'], equipment_crafted: ['equipe.html#ateliers', 'Voir les recettes'], charcoal: ['equipe.html#ateliers', 'Voir les recettes'], iron_ingot: ['equipe.html#ateliers', 'Voir les recettes'], species: ['equipe.html#bestiaire', 'Voir le Bestiaire'], wins: ['equipe.html#bestiaire', 'Voir le Bestiaire'], monster_win: ['equipe.html#bestiaire', 'Voir le Bestiaire'], listings: ['equipe.html#marche', 'Voir le Marché'], delivered: ['equipe.html#marche', 'Voir le Marché'], moka_level: ['equipe.html#mokas', 'Voir les Mokas'], equipped: ['equipe.html#opti', 'Voir les conseils'], farm_level: ['equipe.html#metiers', 'Voir les Métiers'], harvest_types: ['equipe.html#metiers', 'Voir les Métiers'], flax: ['index.html', 'Voir la Carte'], wild_types: ['index.html', 'Voir la Carte'], cells: ['index.html', 'Voir la Carte'], biomes: ['index.html', 'Voir la Carte'], meadow_cells: ['index.html', 'Voir la Carte'], echo_trees: ['index.html', 'Voir la Carte'] };
  let donnees = null, demande = 0, contactQ = false;
  const titreDe = (code, nom) => propre(window.QUETES, code)?.[0] || nom || maj1(lisible(code.replace(/^q_/, ''))), texteDe = (code) => propre(window.QUETES, code)?.[1] || '';
  // Le personnage de la quête, posé sur sa carte. Sans connexion au jeu, la carte reste comme avant.
  function avecPortrait(li, code) {
    const p = propre(window.PORTRAITS_QUETES, code);
    if (!p) return li;
    const i = h('img', { src: `https://mokaonline.com/assets/dialogues/${p}.webp`, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }), s = h('span', { class: 'q-pnj', 'aria-hidden': 'true' }, i);
    i.onerror = () => { s.remove(); li.classList.remove('avec-pnj'); };
    li.classList.add('avec-pnj'); li.prepend(s);
    return li;
  }
  const lienCarte = (cell, texte) => { const c = cellules.get(cell); return c ? h('a', { class: 'q-lien', href: `index.html#${c.c.map(Math.round).join(',')}` }, texte) : ''; };
  const jauge = (nom, a, sur, fini) => h('li', { class: fini || a >= sur ? 'fait' : '' }, h('span', {}, nom), h('b', { class: 'num' }, `${Math.min(a, sur)} / ${sur}`), h('div', { class: 'barre', 'aria-hidden': 'true' }, h('i', { style: { width: `${sur ? Math.min(100, 100 * a / sur) : 0}%` } })));

  function gain(g) {
    const rune = /runes\/(?:\w+\/)*(\w+)\.\w+$/.exec(g.image || '')?.[1], r = g.genre === 'starter_rune' ? { id: rune || (g.nom || '').toLowerCase().replace(/[^a-z0-9]+/g, '_'), nom: g.nom } : /* image intégrée écartée : le nom anglais donne la clé */ g.genre === 'rune' ? { id: g.id || rune } : null;
    const nom = r ? nomObjet(r) : propre(window.GAINS_QUETES, g.id) || (g.genre === 'currency' ? maj1(g.nom || lisible(g.id || '')) : nomObjet({ id: g.id || '', nom: g.nom }));
    return h('li', {}, image(g.image || (r ? imageRune(r) : null), nom, '', g.genre === 'resource' ? g.id : null), h('span', {}, `${nom}${g.nb > 1 ? ` ×${g.nb}` : ''}`));
  }
  const gains = (l, titre = 'Récompenses') => (l.length ? h('ul', { class: 'q-gains', 'aria-label': titre }, l.map(gain)) : '');
  // Aide tirée des autres écrans : quelles runes, quels plats sont faisables tout de suite.
  function astuce(q) {
    const genre = { rune_recipes: 'rune', meal_recipes: 'plat', equipment_crafted: 'equipement' }[q.objectifs.find((o) => !o.fini)?.code];
    if (!genre) return '';
    try {
      const a = JSON.parse(localStorage.getItem('carte-moka-ateliers')), l = a.recettes.filter((r) => r.genre === genre && AteliersCalcul.evaluer(r, a.stocks).nb > 0).map(nomObjet);
      return l.length ? h('p', { class: 'q-astuce' }, h('b', {}, 'Tu peux déjà fabriquer : '), l.length > 4 ? `${l.slice(0, 4).join(', ')} et ${l.length - 4} autres` : enumerer(l), '.') : h('p', { class: 'q-astuce' }, 'Il te manque encore des ingrédients pour toutes tes recettes connues.');
    } catch { return ''; }
  }
  function carteActive(q) {
    const prete = Q.prete(q), histoire = propre(HISTOIRE, q.code), ou = OU[q.objectifs.find((o) => !o.fini)?.code];
    return avecPortrait(h('li', { class: `quete ${prete ? 'prete' : ''}` }, h('div', { class: 'q-tete' }, h('h3', {}, titreDe(q.code, q.nom)), h('span', { class: 'q-etat' }, prete ? (histoire ? `Retourne voir ${histoire.qui}` : 'Récompense à prendre') : propre(window.ETATS_QUETES, q.etat) || 'En cours')), h('p', {}, texteDe(q.code)),
      q.code === 'q_archibald' ? progresArbres(q) : h('ul', { class: 'q-jauges' }, q.objectifs.map((o) => jauge(propre(window.OBJECTIFS_QUETES, o.code) || maj1(lisible(o.code)), o.a, o.sur, o.fini)), q.besoins.filter((b) => b.id).map((b) => jauge(nomObjet({ id: b.id }), b.a, b.sur))),
      prete ? '' : astuce(q), gains(q.gains), h('p', { class: 'q-liens' }, histoire ? lienCarte(histoire.cell, `Voir ${histoire.qui} sur la carte`) : ou && !prete ? h('a', { class: 'q-lien', href: ou[0] }, ou[1]) : '')), q.code);
  }
  function progresArbres(q) {
    const z = donnees.arbres && Q.arbres(BIOMES_JEU, donnees.arbres, (c) => cellules.get(c)?.b);
    if (!z) return h('p', { class: 'note' }, 'Tes zaaps n’ont pas encore été lus.');
    const o = q?.objectifs.find((x) => x.code === 'echo_trees');
    return h('div', {}, h('ul', { class: 'q-jauges' }, jauge('Zaaps éveillés (Arbres Écho)', o ? o.a : z.eveilles, o?.sur || z.total)), z.manquants.length ? h('p', { class: 'note' }, `Il reste : ${enumerer(z.manquants.map((b) => window.BIOMES[b]?.[0] || lisible(b)))}.`) : '');
  }
  function carteHistoire(code) {
    const x = HISTOIRE[code], arch = code === 'q_archibald', z = arch && donnees.arbres && Q.arbres(BIOMES_JEU, donnees.arbres, (c) => cellules.get(c)?.b), pret = z && !z.manquants.length, c = cellules.get(x.cell), zaap = donnees.arbres?.some((a) => a.cell === x.cell);
    return avecPortrait(h('li', { class: 'quete prete' }, h('div', { class: 'q-tete' }, h('h3', {}, titreDe(code)), h('span', { class: 'q-etat' }, 'Pas encore commencée')), h('p', {}, texteDe(code)), arch ? progresArbres() : '',
      h('p', { class: 'q-astuce' }, h('b', {}, `Va parler à ${x.qui}`), c ? `, ${window.BIOMES[c.b]?.[0] || lisible(c.b)}, map ${c.c.map(Math.round).join(', ')}${zaap ? '. Un zaap que tu as déjà t’y emmène directement' : ''}.` : '.', pret ? ' Tous les zaaps sont éveillés : va lui parler.' : ''),
      arch ? h('p', {}, 'Pendant la discussion, demande-lui ce que tu y gagnes : c’est là qu’il parle de sa rune.') : '', x.rune ? gains([{ genre: 'rune', id: x.rune, image: x.rune === 'echo_step' ? 'runes/echo_step.png' : null }], 'Récompense annoncée') : '', h('p', { class: 'q-liens' }, lienCarte(x.cell, `Voir ${x.qui} sur la carte`))), code);
  }
  function carteChronique(a) {
    const [nom, texte] = propre(window.CHRONIQUES, a.code) || [maj1(lisible(a.code)), ''], fini = a.etat === 'completed';
    return h('li', { class: 'quete' }, h('div', { class: 'q-tete' }, h('h3', {}, nom), h('span', { class: `q-etat ${fini ? 'ok' : ''}` }, fini ? 'Terminée' : a.etat === 'locked' ? 'Verrouillée' : 'En cours')), fini ? '' : h('p', {}, texte), h('ul', { class: 'q-jauges' }, a.objectifs.map((o) => jauge(`${propre(window.OBJECTIFS_CHRONIQUES, o.code) || maj1(lisible(o.code))} (toi : ${o.moi})`, o.a, o.sur))));
  }
  // Sans lecture du jeu : toutes les quêtes connues, avec leurs récompenses quand quelqu'un les a eues.
  function catalogue() {
    const codes = Object.keys(window.QUETES), recus = window.Commun?.donnees.gains || {};
    ecrire($('q-resume'), `${codes.length} quêtes connues, avec leurs récompenses.`);
    $('q-avance').hidden = true;
    const carte = (code) => { const x = propre(HISTOIRE, code), c = x && cellules.get(x.cell); return avecPortrait(h('li', { class: 'quete' }, h('h3', {}, titreDe(code)), h('p', {}, texteDe(code)), c ? h('p', { class: 'q-astuce' }, h('b', {}, `Parle à ${x.qui}`), `, ${window.BIOMES[c.b]?.[0] || lisible(c.b)}, map ${c.c.map(Math.round).join(', ')}.`) : '', gains((propre(recus, code) || []).map((g) => ({ ...g, genre: g.genre || '' }))), c ? h('p', { class: 'q-liens' }, lienCarte(x.cell, `Voir ${x.qui} sur la carte`)) : ''), code); };
    const histoire = codes.filter((c) => propre(HISTOIRE, c)), autres = codes.filter((c) => !propre(HISTOIRE, c));
    const bloc = (titre, l) => h('section', { class: 'panneau' }, h('h2', {}, titre), h('ul', { class: 'q-liste' }, l.map(carte)));
    refaire($('q-corps'), [bloc('Données par un personnage', histoire), bloc('Dans le journal', autres)]);
    ageQ();
  }
  function afficherQuetes() {
    if (!donnees?.journal) { catalogue(); return; }
    const t = Q.classer(donnees.journal, Object.keys(window.QUETES), Object.keys(HISTOIRE)), reste = t.total - t.finies.length;
    ecrire($('q-resume'), reste ? `${t.finies.length} quête${t.finies.length > 1 ? 's finies' : ' finie'} sur ${t.total}. Il en reste ${reste}.` : `Les ${t.total} quêtes connues sont finies.`);
    $('q-avance').hidden = false; $('q-avance').firstElementChild.style.width = `${100 * t.finies.length / t.total}%`;
    const bloc = (titre, l, note) => (l.length ? [h('section', { class: 'panneau' }, h('h2', {}, titre), note ? h('p', { class: 'note' }, note) : '', h('ul', { class: 'q-liste' }, l))] : []);
    const finies = [...t.finies].sort((a, b) => S(b.le || '').localeCompare(S(a.le || '')));
    const ouvert = $('q-corps').querySelector('details')?.open;
    refaire($('q-corps'), [
      ...bloc('À faire', [...t.actives.map(carteActive), ...t.aDemander.map(carteHistoire)]),
      ...bloc('Pas encore proposées', t.aVenir.map((c) => avecPortrait(h('li', { class: 'quete' }, h('h3', {}, titreDe(c)), h('p', {}, texteDe(c))), c)), 'Le jeu connaît ces quêtes, mais ne te les propose pas pour l’instant.'),
      ...bloc('Chroniques de guilde', donnees.chroniques ? donnees.chroniques.map(carteChronique) : [h('li', { class: 'message' }, 'Les chroniques n’ont pas pu être lues.')]),
      h('section', { class: 'panneau' }, h('details', { open: ouvert ? '' : null }, h('summary', { 'data-f': 'quetes:finies' }, `Quêtes finies (${finies.length})`), h('ul', { class: 'q-finies' }, finies.map((q) => avecPortrait(h('li', {}, h('div', {}, h('strong', {}, titreDe(q.code)), h('small', {}, q.le ? new Date(q.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '')), gains(q.gains)), q.code))))),
    ]);
    ageQ();
  }
  function ageQ() {
    if (!donnees) return ecrire($('q-age'), '');
    ecrire($('q-age'), direAge(donnees.le, donnees.erreur));
  }
  const visibleQ = () => ['#quetes', '#accueil', ''].includes(location.hash);
  function demander(force) {
    if (!visibleQ() || document.hidden || (!force && Date.now() - demande < 2 * MIN)) return;
    demande = Date.now();
    window.postMessage({ type: 'moka-quetes-demande' }, location.origin);
    window.postMessage({ type: 'moka-ateliers-demande' }, location.origin); // pour « tu peux déjà fabriquer »
  }
  const tab = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  function recevoir(o, garder) {
    if (!o || typeof o !== 'object' || (donnees && o.le < donnees.le)) return;
    const j = o.journal && { actives: tab(o.journal.actives).filter((q) => typeof q.code === 'string').map((q) => ({ ...q, part: Number(q.part) || 0, objectifs: tab(q.objectifs), besoins: tab(q.besoins), gains: tab(q.gains) })), finies: tab(o.journal.finies).filter((q) => typeof q.code === 'string').map((q) => ({ ...q, gains: tab(q.gains) })) };
    donnees = { le: Number(o.le) || 0, erreur: o.erreur || null, journal: j || null, chroniques: Array.isArray(o.chroniques) && tab(o.chroniques).map((a) => ({ ...a, objectifs: tab(a.objectifs) })), arbres: Array.isArray(o.arbres) ? tab(o.arbres) : null };
    if (garder) try { localStorage.setItem(CLE_Q, JSON.stringify(o)); } catch { /* copie facultative */ }
    afficherQuetes();
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.type === 'moka-ateliers' && e.data.ateliers && visibleQ()) setTimeout(afficherQuetes, 0);
    if (e.data?.type !== 'moka-quetes') return;
    contactQ = true;
    if (e.data.quetes) recevoir(e.data.quetes, true); else if (!donnees) afficherQuetes();
  });
  $('q-actualiser').onclick = () => { demander(true); annoncer(donnees && Date.now() - donnees.le < MIN ? 'Déjà à jour. Les quêtes sont relues au plus une fois par minute.' : 'Lecture demandée au jeu.'); };
  addEventListener('hashchange', () => { if (visibleQ()) afficherQuetes(); demander(); });
  document.addEventListener('visibilitychange', () => demander());
  setInterval(() => { ageQ(); demander(); }, 15000);
  try { recevoir(JSON.parse(localStorage.getItem(CLE_Q))); } catch { /* pas de copie */ }
  afficherQuetes();
  for (const ms of [0, 1500]) setTimeout(() => { if (!contactQ) { demande = 0; demander(); } }, ms);
})();
