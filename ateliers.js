'use strict';
// Écran Ateliers : runes, sceaux, équipement, plats et fonderie. L'extension lit les recettes (ateliers.js de son côté) ; les calculs sont dans ateliers-calcul.js.
(() => {
  const CLE_A = 'carte-moka-ateliers', { TYPES, stat, nomObjet, sansAccent, image, filtreEmplacement } = window.Objets;
  const GENRES = [['tous', 'Tout'], ['equipement', 'Équipement'], ['rune', 'Runes'], ['sceau', 'Sceaux'], ['plat', 'Plats'], ['fonderie', 'Fonderie']];
  // donnees : toutes les recettes connues du site, avec les miennes et mon stock par-dessus. donnees.sans : aucune lecture de mon jeu.
  let donnees = null, genre = 'tous', demande = 0, contactA = false, lanceurs = new Map();
  const emplacement = filtreEmplacement($('a-types'), () => afficherAteliers());

  function nettoyer(a) {
    if (!a || typeof a !== 'object' || !Array.isArray(a.recettes)) return null;
    const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), paires = (v) => (Array.isArray(v) ? v.filter(Array.isArray) : []);
    const recettes = a.recettes.filter((r) => r && typeof r.id === 'string' && Array.isArray(r.cout)).map((r) => ({ ...r, cout: paires(r.cout).filter(([x, n]) => typeof x === 'string' && n > 0), stats: paires(r.stats), prerequis: paires(r.prerequis) }));
    const inconnus = (Array.isArray(a.inconnus) ? a.inconnus : []).filter((r) => r && typeof r.id === 'string').map((r) => ({ ...r, inconnu: true, cout: [], stats: paires(r.stats), prerequis: paires(r.prerequis) }));
    return { le: Number(a.le) || 0, erreur: a.erreur || null, recettes, inconnus, totaux: objet(a.totaux), possede: objet(a.possede), stocks: objet(a.stocks), images: objet(a.images) };
  }
  // Qui lâche quoi, d'après la copie du Bestiaire.
  function chargerLanceurs() {
    lanceurs = new Map();
    try { for (const p of (window.Commun?.bestiaire(null) || JSON.parse(localStorage.getItem('carte-moka-bestiaire'))).pages) for (const o of p.butin || []) if (o?.genre === 'resource') (lanceurs.get(o.id) || lanceurs.set(o.id, []).get(o.id)).push(propre(window.MONSTRES, p.id) || { black_sheep: 'Mouton noir', armored_sheep: 'Mouton Maillé' }[p.id] || p.nom || lisible(p.id)); } catch { /* bestiaire pas encore lu */ }
  }
  const POUSSE = new Set(['ash_log', 'carrot', 'granit_block', 'iron_ore']);
  function ouTrouver(res) {
    const l = [], biomes = Object.entries(window.RESSOURCES_BIOMES).filter(([, v]) => Object.values(v).flat().includes(res)).map(([b]) => window.BIOMES[b][0]);
    const fait = donnees.recettes.find((r) => r.genre === 'fonderie' && r.id === res), m = lanceurs.get(res) || [];
    if (fait) { const { nb } = AteliersCalcul.evaluer(fait, donnees.stocks); l.push(`Fonderie${nb ? `, ${nb} possible${nb > 1 ? 's' : ''}` : ''}`); }
    if (POUSSE.has(res)) l.push('à la base');
    if (biomes.length) l.push(biomes.length > 2 ? `récolte dans ${biomes.length} biomes` : `récolte : ${enumerer(biomes)}`);
    if (res === 'rift_thread') l.push('failles des Ravaudeurs'); // absents du livre du jeu, donc de `lanceurs`
    if (m.length) l.push(m.length > 3 ? `${m.slice(0, 2).join(', ')} et ${m.length - 2} autres monstres` : enumerer(m));
    return l.length ? maj1(l.join(' ; ')) : 'Origine pas encore connue';
  }
  const tempsDe = (s) => (s < 120 ? `${s} s` : `${Math.round(s / 60)} min`);
  function resumeDe(r) {
    if (r.genre === 'equipement') return [[propre(TYPES, r.type) || 'Équipement', r.niveau > 1 && `niveau ${r.niveau}`].filter(Boolean).join(', '), r.stats.map(([s, a, b]) => `${stat(s)} ${a} à ${b}`).join(', ')];
    if (r.genre === 'rune') return [[`Rune ${propre(TYPES, r.type) || ''}`.trim(), r.niveau > 1 && `niveau ${r.niveau}`, r.mana && `${r.mana} mana`, r.energie && `${r.energie} énergie`].filter(Boolean).join(', '), r.prerequis.length ? `Demande ${enumerer(r.prerequis.map(([s, n]) => `${n} en ${stat(s)}`))}` : ''];
    if (r.genre === 'sceau') return [r.id === 'runic_maul_seal' ? 'Ouvre une défense de tours, de 1 à 4 joueurs' : 'Ouvre un donjon', ''];
    if (r.genre === 'plat') { const n = /reduce_hunger_(\d+)/.exec(r.effet || '')?.[1]; return [[n ? `Faim −${n}` : 'Plat', r.duree && tempsDe(r.duree)].filter(Boolean).join(', '), r.niveauCuisine ? `Cuisine niveau ${r.niveauCuisine}` : '']; }
    return [['Fonderie', r.duree && `${tempsDe(r.duree)} de référence`].filter(Boolean).join(', '), r.verrou ? `Demande la fonderie niveau ${r.batiment || '?'}` : ''];
  }
  const SCEAUX = { silent_pastures_seal: 'dungeon-portals/silent-pastures-seal.webp', runic_maul_seal: 'runes/legacy/windy_slap.webp' };
  const imageDe = (r) => (r.genre === 'rune' ? window.Objets.imageRune(r) : r.image) || propre(donnees.images, r.id) || propre(SCEAUX, r.id) || (r.genre === 'plat' ? `recipes/${r.id}.png` : null);
  function carteRecette({ r, e }) {
    const nom = nomObjet(r), [l1, l2] = resumeDe(r), p = r.genre === 'equipement' ? propre(donnees.possede, r.id) : null, stock = r.genre === 'fonderie' ? Number(propre(donnees.stocks, r.id)) || 0 : null;
    if (r.inconnu) return h('li', { class: 'recette inconnue' }, image(r.genre === 'rune' ? window.Objets.imageRune(r) : r.image, nom), h('h2', {}, nom), h('span', { class: 'combien' }, 'À apprendre'), h('span', { class: 'quoi' }, l1, l2 && h('br'), l2, p && h('br'), p && `Tu en as ${p.nb}${p.portes ? `, dont ${p.portes} porté${p.portes > 1 ? 's' : ''}` : ''}`));
    return h('li', { class: `recette ${e.nb ? 'oui' : ''}` }, image(imageDe(r), nom, '', r.genre === 'fonderie' ? r.id : null), h('h2', {}, nom), h('span', { class: 'combien' }, donnees.sans ? '' : r.pasApprise ? 'Pas apprise' : r.verrou ? 'Verrouillé' : e.nb ? `×${e.nb * (r.donne || 1)}` : `${Math.floor(e.part * 100)} %`),
      h('span', { class: 'quoi' }, l1, l2 && h('br'), l2, p && h('br'), p && `Tu en as ${p.nb}${p.portes ? `, dont ${p.portes} porté${p.portes > 1 ? 's' : ''}` : ''}`, !donnees.sans && stock != null && h('br'), !donnees.sans && stock != null && `En stock : ${stock}`),
      h('ul', { 'aria-label': `Ingrédients de ${nom}` }, r.cout.map(([x, n]) => { const s = Number(propre(donnees.stocks, x)) || 0, m = nomObjet({ id: x }); return h('li', { class: s < n && !donnees.sans ? 'manque' : '' }, image(propre(donnees.images, x), m, '', x), h('span', {}, m), h('b', {}, donnees.sans ? `×${n}` : `${s} / ${n}`), s < n && h('small', {}, `${donnees.sans ? '' : `Manque ${n - s}. `}${ouTrouver(x)}`, Object.values(window.RESSOURCES_BIOMES).some((v) => Object.values(v).flat().includes(x)) ? h('a', { href: `index.html#ressource=${x}` }, ' Voir sur la carte') : '')); })));
  }
  function totauxDe(tous) {
    if (donnees.sans) return '';
    const l = [['equipement', 'équipements', ''], ['rune', 'runes', ' à l’atelier']].filter(([g]) => donnees.totaux[g] > 0).map(([g, n, ou]) => `${tous.filter((x) => x.r.genre === g && !x.r.pasApprise).length} ${n} sur ${donnees.totaux[g]}${ou}`);
    return l.length ? ` Recettes connues : ${l.join(', ')}.` : '';
  }
  function afficherAteliers() {
    if (!donnees) {
      ecrire($('a-resume'), ATTENTE_JEU);
      ecrire($('a-age'), ''); $('a-note').hidden = true; $('a-liste').replaceChildren();
      return;
    }
    const tous = donnees.recettes.map((r) => ({ r, e: donnees.sans || r.pasApprise ? { ...AteliersCalcul.evaluer(r, donnees.stocks), nb: 0 } : AteliersCalcul.evaluer(r, donnees.stocks) })), n = tous.filter((x) => x.e.nb).length, sues = tous.filter((x) => !x.r.pasApprise).length;
    $('a-faisable').closest('label').hidden = !!donnees.sans;
    ecrire($('a-resume'), donnees.sans ? `${tous.length} recettes, avec leurs ingrédients et où les trouver.` : `${n} recette${n > 1 ? 's' : ''} fabricable${n > 1 ? 's' : ''} maintenant, sur ${sues} apprise${sues > 1 ? 's' : ''}.${totauxDe(tous)}`);
    for (const b of $('a-genres').children) { const g = b.dataset.g, k = tous.filter((x) => (g === 'tous' || x.r.genre === g) && (donnees.sans || x.e.nb)).length; ecrire(b, `${GENRES.find(([x]) => x === g)[1]} ${k}`); b.setAttribute('aria-pressed', g === genre); }
    emplacement.dessiner(genre, (t) => tous.filter((x) => x.r.genre === 'equipement' && (t === 'tous' || x.r.type === t) && (donnees.sans || x.e.nb)).length);
    const q = sansAccent($('a-q').value.trim());
    const avec = $('a-inconnus').checked && !$('a-faisable').checked;
    $('a-inconnus-choix').hidden = !donnees.inconnus.length;
    const l = [...tous, ...(avec ? donnees.inconnus.map((r) => ({ r, e: { nb: 0, part: 0, manques: [] } })) : [])].filter(({ r, e }) => (genre === 'tous' || (r.genre === genre && emplacement.garde(genre, r.type))) && (!$('a-faisable').checked || e.nb) && (!q || [nomObjet(r), ...resumeDe(r), ...r.cout.map(([x]) => nomObjet({ id: x }))].some((x) => sansAccent(x).includes(q)))).sort((a, b) => !!a.r.inconnu - !!b.r.inconnu || !!a.r.pasApprise - !!b.r.pasApprise || AteliersCalcul.comparer(a, b) || nomObjet(a.r).localeCompare(nomObjet(b.r), 'fr'));
    $('a-liste').replaceChildren(...(l.length ? l.map(carteRecette) : [h('li', { class: 'note' }, 'Aucune recette ne correspond.')]));
    $('a-note').hidden = false;
    age();
  }
  function age() {
    if (!donnees || donnees.sans) return;
    ecrire($('a-age'), direAge(donnees.le, donnees.erreur));
  }
  function demander(force) {
    if (location.hash !== '#ateliers' || document.hidden || (!force && Date.now() - demande < 2 * MIN)) return;
    demande = Date.now(); chargerLanceurs();
    window.postMessage({ type: 'moka-ateliers-demande' }, location.origin);
  }
  function recevoir(a, garder) {
    const v = nettoyer(a);
    if (!v || (donnees && v.le < donnees.le)) return;
    donnees = nettoyer(window.Commun?.ateliers(v) || v);
    if (garder) try { localStorage.setItem(CLE_A, JSON.stringify(a)); } catch { /* copie facultative */ }
    afficherAteliers();
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-ateliers') return;
    contactA = true;
    if (e.data.ateliers) recevoir(e.data.ateliers, true); else if (!donnees) afficherAteliers();
  });
  $('a-genres').append(...GENRES.map(([g, n]) => h('button', { type: 'button', 'data-g': g, 'aria-pressed': g === genre ? 'true' : 'false', onclick: () => { genre = g; emplacement.remettre(); afficherAteliers(); } }, n)));
  try { $('a-inconnus').checked = localStorage.getItem('carte-moka-inconnus') !== 'non'; } catch { /* montrés par défaut */ }
  $('a-inconnus').onchange = () => { try { localStorage.setItem('carte-moka-inconnus', $('a-inconnus').checked ? 'oui' : 'non'); } catch { /* réglage non retenu */ } afficherAteliers(); };
  $('a-q').oninput = $('a-faisable').onchange = afficherAteliers;
  $('a-actualiser').onclick = () => { demander(true); annoncer(donnees && Date.now() - donnees.le < 20000 ? 'Déjà à jour.' : 'Lecture des recettes demandée au jeu.'); };
  addEventListener('hashchange', () => demander());
  document.addEventListener('visibilitychange', () => demander());
  setInterval(() => { age(); demander(); }, 15000);
  chargerLanceurs();
  { const c = window.Commun?.ateliers(null); if (c) donnees = { ...nettoyer(c), sans: true }; }
  try { recevoir(JSON.parse(localStorage.getItem(CLE_A))); } catch { /* pas de copie */ }
  afficherAteliers();
  for (const ms of [0, 1500]) setTimeout(() => { if (!contactA) { demande = 0; demander(); } }, ms);
})();
