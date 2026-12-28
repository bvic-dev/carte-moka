'use strict';
// Écran Opti : points de stats (simulation), runes et équipement conseillés. Lecture par l'extension (opti.js de son côté), calculs dans opti-calcul.js.
(() => {
  const O = window.OptiCalcul, CLE_O = 'carte-moka-opti', CLE_P = 'carte-moka-profils', { TYPES, stat, nomObjet, sansAccent, image } = window.Objets;
  const ELEMENTS = { strength: 'Terre', intelligence: 'Feu', agility: 'Air', luck: 'Eau' };
  let d = null, choisi = null, profils = {}, demande = 0, contactO = false, equipe = [], plan = { runes: new Map(), pieces: new Map() }, ateliers = null;
  try { profils = JSON.parse(localStorage.getItem(CLE_P)) || {}; } catch { /* profils automatiques */ }

  const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), tab = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const paires = (v) => (Array.isArray(v) ? v.filter((x) => Array.isArray(x) && typeof x[0] === 'string') : []);
  const nettoyerRune = (r) => ({ ...r, id: S(r.id || ''), image: window.Objets.imageRune(r), niveau: Number(r.niveau) || 1, mana: Number(r.mana) || 0, energie: Number(r.energie) || 0, effets: tab(r.effets).map((e) => ({ ...e, type: S(e.type || ''), valeur: Number(e.valeur) || 0 })), prerequis: paires(r.prerequis) });
  function nettoyer(o) {
    if (!o || !Array.isArray(o.equipe)) return null;
    const stats = (s) => Object.fromEntries(O.STATS.map((k) => [k, Number(objet(s)[k]) || 0]));
    return { le: Number(o.le) || 0, erreur: o.erreur || null, equipe: tab(o.equipe).filter((m) => typeof m.id === 'string').map((m) => ({ ...m, nom: S(m.nom || 'Moka'), niv: Number(m.niv) || 1, points: Number(m.points) || 0, base: stats(m.base), runes: tab(m.runes).map(nettoyerRune) })),
      sac: tab(o.sac).map((x) => ({ ...x, stats: Object.fromEntries(Object.entries(objet(x.stats)).filter(([k, v]) => O.STATS.includes(k) && Number.isFinite(v))) })), fiches: tab(o.fiches).filter((f) => typeof f.id === 'string').map((f) => ({ ...f, niveau: Number(f.niveau) || 1, stats: paires(f.stats) })), libres: tab(o.libres).map((r) => ({ ...nettoyerRune(r), nb: Number(r.nb) || 0 })), atelier: tab(o.atelier).map(nettoyerRune) };
  }
  function lireAteliers() {
    try { const a = JSON.parse(localStorage.getItem('carte-moka-ateliers')); ateliers = a.recettes.map((r) => ({ ...r, cout: paires(r.cout), stats: paires(r.stats), nb: AteliersCalcul.evaluer({ ...r, cout: paires(r.cout) }, objet(a.stocks)).nb })); } catch { ateliers = null; }
  }
  function preparer() {
    lireAteliers();
    const faisables = new Set((ateliers || []).filter((r) => r.genre === 'rune' && r.nb > 0).map((r) => r.id));
    const elements = new Set([...d.libres, ...d.equipe.flatMap((m) => m.runes), ...d.atelier.filter((r) => faisables.has(r.id))].map((r) => O.degats(r)?.element).filter(Boolean));
    equipe = d.equipe.map((m) => {
      const equipement = d.sac.filter((x) => x.moka === m.id), stats = equipement.reduce((s, x) => O.somme(s, x.stats), m.base), auto = O.profilAuto(m.base, elements);
      return { ...m, equipement, stats, auto, profil: propre(O.PROFILS, profils[m.id]) ? profils[m.id] : auto };
    }).sort((a, b) => b.niv - a.niv || a.nom.localeCompare(b.nom, 'fr'));
    plan = { runes: O.repartirRunes(equipe, d.libres), pieces: O.repartirEquipement(equipe, d.sac) };
    if (!equipe.some((m) => m.id === choisi)) choisi = equipe[0]?.id || null;
  }
  const signe = (n) => (n > 0 ? `+${n}` : S(n));
  const statsTexte = (s) => Object.entries(s).filter(([, v]) => v).map(([k, v]) => `${stat(k)} ${v}`).join(', ');
  const aFaire = (m) => plan.pieces.get(m.id).filter((p) => p.mieux).length + plan.runes.get(m.id).length;

  /* ---------- Runes ---------- */
  const EFFETS = { boost: 'renforce', defended: 'protège', restoration: 'retire un effet', blinded: 'aveugle', burn: 'brûle', tired: 'fatigue', confused: 'rend confus', pushed: 'repousse', fracture: 'fracture' };
  function pourquoi(r, a, m, stats) {
    const l = [], n = O.lancers(r, O.derivees(stats, m.niv)), c = [r.mana && `${r.mana} mana`, r.energie && `${r.energie} énergie`].filter(Boolean).join(' et ');
    if (a.genre === 'degats') l.push(`Dégâts ${ELEMENTS[a.element]}, liés à ${stat(a.element)} (${stats[a.element]}). Affinité ${a.force}, coefficient ${a.coef}`);
    else if (a.genre === 'renfort') l.push(`Renforce ${stat(a.element)} (${stats[a.element]}) : affinité ${a.force}`);
    else { const e = [...new Set(r.effets.map((x) => propre(EFFETS, x.statut)).filter(Boolean))]; l.push(e.length ? `Soutien : ${enumerer(e)}` : 'Soutien ou placement'); }
    if (c) l.push(`${c}${n != null ? `, soit ${n} fois de suite avec ses réserves pleines` : ''}`);
    return l;
  }
  function ligneRune(r, m, stats, { etq, cls = '', note = '', etqCls = '' }) {
    const nom = nomObjet(r);
    return h('li', { class: cls }, image(r.image, nom), h('div', {}, h('strong', {}, nom), pourquoi(r, O.affinite(r, stats, m.profil), m, stats).map((x) => h('small', {}, x)), note && h('small', {}, note)), h('span', { class: `o-etq ${etqCls}` }, etq));
  }
  function panneauRunes(m, base, stats) {
    const mettre = plan.runes.get(m.id), ids = new Set([...m.runes.map((r) => r.id), ...mettre.map((x) => x.rune.id)]);
    const meilleure = (r) => O.affinite(r, stats, m.profil).score;
    const restantes = new Map(d.libres.map((r) => [r.id, r.nb])), chez = new Map();
    for (const x of equipe) for (const { rune } of plan.runes.get(x.id)) { restantes.set(rune.id, restantes.get(rune.id) - 1); chez.set(rune.id, x.nom); }
    const energieOk = (r) => O.lancers(r, O.derivees(stats, m.niv)) !== 0;
    const recette = (id) => ateliers?.find((x) => x.genre === 'rune' && x.id === id), libre = { has: (id) => restantes.get(id) > 0 };
    const autres = [...new Map([...d.atelier, ...d.libres].map((r) => [r.id, r])).values()].filter((r) => !ids.has(r.id)).map((r) => ({ r, p: O.peutPorter(r, base, m.niv), a: O.affinite(r, stats, m.profil) })).filter((x) => x.a.force === 'forte' && (x.a.genre === 'degats' || (x.a.genre === 'renfort' && x.a.element === O.PROFILS[m.profil].stat) || (x.a.genre === 'soutien' && (m.profil === 'soutien' || m.profil === 'tank'))));
    const viser = autres.sort((x, y) => energieOk(y.r) - energieOk(x.r) || (libre.has(y.r.id) && y.p.ok) - (libre.has(x.r.id) && x.p.ok) || (recette(y.r.id)?.nb > 0) - (recette(x.r.id)?.nb > 0) || y.p.ok - x.p.ok || meilleure(y.r) - meilleure(x.r)).slice(0, 6);
    const etatV = ({ r, p }) => {
      const x = recette(r.id), l = [];
      if (!p.ok) {
        const manque = [p.niveau && `le niveau ${p.niveau}`, ...p.manques.map(([s, a, n]) => `${n - a} en ${stat(s)} (${a} sur ${n})`)].filter(Boolean);
        l.push(`Il lui manque ${enumerer(manque)}${p.points ? `, soit ${p.points} point${p.points > 1 ? 's' : ''}` : ''}`);
      }
      if (p.ok && !energieOk(r)) l.push('Il n’a pas assez de réserves pour la lancer une seule fois');
      l.push(libre.has(r.id) ? (p.ok ? 'Tu en as dans ton sac' : 'Tu en as déjà dans ton sac') : chez.has(r.id) ? `Ton dernier exemplaire libre est conseillé à ${chez.get(r.id)}` : x ? (x.nb > 0 ? 'Fabricable maintenant à l’atelier' : 'Recette connue, il manque des ingrédients') : 'Recette pas encore apprise');
      return l.filter(Boolean).join('. ');
    };
    return h('section', { class: 'panneau' }, h('h2', {}, 'Runes'), h('p', { class: 'sous' }, `${m.runes.length} portée${m.runes.length > 1 ? 's' : ''} sur 6 emplacements.`),
      mettre.length ? [h('h3', { style: { 'margin-top': '12px' } }, 'À mettre maintenant'), h('ul', { class: 'o-liste' }, mettre.map(({ rune }) => ligneRune(rune, m, stats, { etq: 'Dans ton sac', cls: 'mettre' })))] : '',
      h('h3', { style: { 'margin-top': '12px' } }, 'Ce qu’il porte'), m.runes.length ? h('ul', { class: 'o-liste' }, m.runes.map((r) => { const f = O.affinite(r, stats, m.profil).force === 'faible'; return ligneRune(r, m, stats, { etq: f ? 'À remplacer un jour' : 'Bien', etqCls: f ? 'retirer' : '' }); })) : h('p', { class: 'note', style: { margin: '6px 0 16px' } }, 'Aucune rune.'),
      viser.length ? [h('h3', {}, 'À viser'), h('ul', { class: 'o-liste' }, viser.map((x) => ligneRune(x.r, m, stats, { etq: x.p.ok && !energieOk(x.r) ? 'Trop chère' : libre.has(x.r.id) && x.p.ok ? 'Dans ton sac' : recette(x.r.id)?.nb > 0 && x.p.ok ? 'À fabriquer' : x.p.ok ? 'Il peut la porter' : 'Plus tard', note: etatV(x) })))] : '');
  }

  /* ---------- Équipement ---------- */
  const plages = (l) => l.map(([s, a, b]) => `${stat(s)} ${a} à ${b}`).join(', ');
  function panneauEquipement(m) {
    const possibles = (ateliers || []).filter((r) => r.genre === 'equipement');
    return h('section', { class: 'panneau' }, h('h2', {}, 'Équipement'), h('p', { class: 'sous' }, `Classé pour le profil « ${O.PROFILS[m.profil].nom} ». Un même objet de ton sac n’est conseillé qu’à un seul Moka. « À viser » : le meilleur objet du jeu à son niveau.`),
      h('ul', { class: 'o-pieces', style: { 'margin-top': '12px' } }, plan.pieces.get(m.id).map((p) => {
        const o = p.mieux || p.porte, fab = O.aFabriquer(p.type, m, possibles, o), vise = O.aViser(p.type, m, d.fiches, fab ? O.moyenne(fab.r.stats) : o?.stats), nom = o ? nomObjet(o) : 'Rien';
        const diff = p.mieux && p.porte ? O.STATS.map((s) => [s, (p.mieux.stats[s] || 0) - (p.porte.stats[s] || 0)]).filter(([, v]) => v).map(([s, v]) => `${stat(s)} ${signe(v)}`).join(', ') : '';
        return h('li', { class: p.mieux ? 'mettre' : '' }, h('h3', {}, `${propre(TYPES, p.type) || lisible(p.type)}${p.mieux ? (p.porte ? ' : à remplacer' : ' : à équiper') : p.porte ? '' : ' : vide'}`), o ? image(o.image, nom) : h('span', { class: 'sans', 'aria-hidden': 'true' }, '–'),
          h('div', {}, h('strong', {}, nom), h('small', {}, o ? statsTexte(o.stats) : 'Rien dans ton sac pour cette place.'), diff && h('small', {}, `À la place de ${nomObjet(p.porte)} : ${diff}`)),
          fab ? h('p', { class: 'fab' }, h('b', {}, `Mieux à fabriquer : ${nomObjet(fab.r)}`), h('br'), plages(fab.r.stats)) : '',
          vise ? h('p', { class: 'fab' }, h('b', {}, `À viser : ${nomObjet(vise.f)}`), h('br'), plages(vise.f.stats), h('br'), h('small', {}, possibles.some((r) => r.id === vise.f.id) ? 'Recette connue, il manque des ingrédients (voir Recettes)' : 'Recette pas encore apprise')) : '');
      })));
  }

  /* ---------- Conseils ---------- */
  // Envoie un conseil dans le simulateur : le vrai Moka, avec ce changement déjà appliqué.
  const tester = (m, x) => window.Builds.tester({ moka: m.id, nom: `Conseil pour ${m.nom}`, points: x.points || {}, runes: [...m.runes.map((r) => r.id), ...(x.runes || [])].slice(0, 6), pieces: plan.pieces.get(m.id).map((p) => { const o = (x.pieces && p.mieux) || p.porte; return o ? `uid:${o.uid}` : null; }) });
  // Tous les conseils à la fois : la rune à débloquer d'abord, puis le reste des points dans la stat du profil.
  function toutEnsemble(m) {
    const clef = O.aDebloquer(m, d.libres)[0], s = O.PROFILS[m.profil].stat, points = { ...clef?.plus }, base = O.somme(m.base, points);
    points[s] = (points[s] || 0) + O.gain(s, base[s], m.points - (clef?.p.points || 0)).plus;
    return { points, pieces: true, runes: [...plan.runes.get(m.id).map((x) => x.rune.id), ...(clef ? [clef.rune.id] : [])] };
  }
  function conseils(m) {
    const l = [], pieces = plan.pieces.get(m.id), a = pieces.filter((p) => p.mieux), r = plan.runes.get(m.id), principale = O.PROFILS[m.profil].stat, prix = O.prix(principale, m.base[principale]);
    if (a.length) l.push([`Équipe ${a.length} objet${a.length > 1 ? 's' : ''} de ton sac`, enumerer(a.map((p) => nomObjet(p.mieux))), { pieces: true }]);
    if (r.length) l.push([`Mets ${r.length} rune${r.length > 1 ? 's' : ''} de ton sac`, enumerer(r.map((x) => nomObjet(x.rune))), { runes: r.map((x) => x.rune.id) }]);
    const clef = O.aDebloquer(m, d.libres)[0];
    if (clef) l.push([`Débloque ${nomObjet(clef.rune)} pour ${clef.p.points} point${clef.p.points > 1 ? 's' : ''}`, `Il lui manque ${enumerer(clef.p.manques.map(([s, a, n]) => `${n - a} en ${stat(s)}`))}, et tu as déjà cette rune dans ton sac.`, { points: clef.plus, runes: [clef.rune.id] }]);
    if (m.base.luck > Math.max(m.base.strength, m.base.intelligence, m.base.agility) && ![...d.atelier, ...d.libres].some((r) => O.degats(r)?.element === 'luck')) l.push(['Sa meilleure stat est la Chance', 'Mais aucune rune connue ne fait de dégâts d’Eau pour l’instant. Elle aide surtout ses coups critiques.']);
    if (m.points) {
      const g = O.gain(principale, m.base[principale], m.points);
      l.push([`Dépense ses ${m.points} points`, `Pour son profil, ${stat(principale)} passerait de ${m.base[principale]} à ${m.base[principale] + g.plus}. Teste d’autres répartitions dans Builds.`, { points: { [principale]: g.plus } }]);
    } else if (prix > 1) l.push([`${stat(principale)} coûte maintenant ${prix} points`, `À ${m.base[principale]}, chaque +1 vaut ${prix} points. ${O.STATS.filter((s) => s !== principale && O.prix(s, m.base[s]) === 1 && (O.PROFILS[m.profil].poids[s] || 0) >= 1).map(stat).join(' et ') || 'D’autres stats'} reste${O.STATS.filter((s) => s !== principale && O.prix(s, m.base[s]) === 1 && (O.PROFILS[m.profil].poids[s] || 0) >= 1).length > 1 ? 'nt' : ''} à 1 point.`]);
    return l;
  }
  function afficherOpti() {
    if (!d) {
      ecrire($('o-resume'), ATTENTE_JEU);
      ecrire($('o-age'), ''); $('o-mokas').replaceChildren(); $('o-fiche').replaceChildren();
      return;
    }
    const n = equipe.reduce((t, m) => t + aFaire(m), 0), pts = equipe.reduce((t, m) => t + m.points, 0);
    ecrire($('o-resume'), [n && `${n} objet${n > 1 ? 's' : ''} et rune${n > 1 ? 's' : ''} de ton sac peuvent servir tout de suite`, pts && `${pts} points de stats à dépenser`].filter(Boolean).join(', ').concat('.').replace(/^\.$/, d.equipe.length ? 'Ton équipe est à jour.' : ATTENTE_JEU));
    refaire($('o-mokas'), equipe.map((m) => { const k = aFaire(m); return h('button', { type: 'button', 'aria-pressed': m.id === choisi ? 'true' : 'false', 'data-f': `opti:moka:${m.id}`, onclick: () => { choisi = m.id; afficherOpti(); } }, med(m), h('strong', {}, m.nom), h('small', { class: k || m.points ? 'o-faire' : '' }, k ? `${k} à mettre${m.points ? `, ${m.points} pts` : ''}` : m.points ? `${m.points} points` : `Niveau ${m.niv}`)); }));
    const m = equipe.find((x) => x.id === choisi);
    if (m) {
      const c = conseils(m), aTester = c.filter(([, , x]) => x);
      const choix = h('select', { id: 'o-profil', 'data-f': 'opti:profil', onchange: (ev) => { const v = ev.target.value; if (v === 'auto') delete profils[m.id]; else profils[m.id] = v; try { localStorage.setItem(CLE_P, JSON.stringify(profils)); } catch { /* réglage non retenu */ } preparer(); afficherOpti(); } }, h('option', { value: 'auto' }, `Automatique (${O.PROFILS[m.auto].nom})`), Object.entries(O.PROFILS).map(([k, p]) => h('option', { value: k }, p.nom)));
      choix.value = propre(profils, m.id) || 'auto';
      refaire($('o-fiche'), [h('section', { class: 'panneau' }, h('div', { class: 'o-tete' }, h('h2', {}, `${m.nom}, niveau ${m.niv}`), h('label', {}, 'Je le joue en', choix)),
        h('ul', { id: 'o-conseils' }, c.length ? c.map(([t, x, f]) => h('li', { class: f ? 'avec' : 'calme' }, h('div', {}, h('strong', {}, t), h('span', {}, x)), f && h('button', { type: 'button', onclick: () => tester(m, f) }, 'Tester dans Builds'))) : h('li', { class: 'calme' }, h('strong', {}, 'Rien à changer avec ce que tu as'), h('span', {}, 'Regarde les runes à viser et ce que tu peux fabriquer.'))),
        aTester.length > 1 ? h('p', { style: { 'margin-top': '10px' } }, h('button', { type: 'button', class: 'principal', onclick: () => tester(m, toutEnsemble(m)) }, 'Tester tous ces conseils ensemble')) : '',
        h('p', { class: 'note', style: { 'margin-top': '10px' } }, `Le classement donne plus de valeur à ${enumerer(Object.entries(O.PROFILS[m.profil].poids).filter(([, v]) => v >= 1).map(([s]) => stat(s)))}. C’est notre choix : le jeu ne donne pas sa formule de dégâts.`)),
      panneauEquipement(m), panneauRunes(m, m.base, m.stats)]);
    }
    age();
  }
  function age() {
    if (!d) return;
    ecrire($('o-age'), direAge(d.le, d.erreur));
  }
  // Lecture lourde (plusieurs Mo) : à l'ouverture si elle date de plus de dix minutes, ou à la demande.
  function demander(force) {
    if (!['#opti', '#builds', '#sac', '#trouver', '#marche'].includes(location.hash) || document.hidden || (!force && (Date.now() - demande < MIN || (d && !d.erreur && d.fiches.length && Date.now() - d.le < 10 * MIN)))) return;
    demande = Date.now();
    window.postMessage({ type: 'moka-ateliers-demande' }, location.origin); // stock et recettes, pour « à fabriquer »
    window.postMessage({ type: 'moka-opti-demande' }, location.origin);
  }
  function recevoir(o, garder) {
    const v = nettoyer(o);
    if (!v || (d && v.le < d.le)) return;
    d = v; preparer();
    if (garder) try { localStorage.setItem(CLE_O, JSON.stringify(o)); } catch { /* copie facultative */ }
    afficherOpti();
    dispatchEvent(new Event('opti-maj')); // builds.js s'en sert
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.type === 'moka-ateliers' && e.data.ateliers && d) setTimeout(() => { lireAteliers(); if (location.hash === '#opti') afficherOpti(); }, 0);
    if (e.data?.type !== 'moka-opti') return;
    contactO = true;
    if (e.data.opti) recevoir(e.data.opti, true); else if (!d) afficherOpti();
  });
  window.OptiDonnees = { lire: () => d, pourBuilds: () => (window.Commun ? window.Commun.opti(d) : d), choisir: (id) => { choisi = id; afficherOpti(); }, conseils: () => (d ? equipe.map((m) => ({ id: m.id, nom: m.nom, objets: aFaire(m), points: m.points })) : []), demander, etatRecettes: () => ateliers };
  $('o-actualiser').onclick = () => { demander(true); annoncer(d && Date.now() - d.le < MIN ? 'Déjà à jour. Les conseils sont relus au plus une fois par minute.' : 'Lecture demandée au jeu, quelques secondes.'); };
  addEventListener('hashchange', () => { demander(); if (location.hash === '#opti' && d) { lireAteliers(); afficherOpti(); } });
  document.addEventListener('visibilitychange', () => demander());
  setInterval(() => { age(); demander(); }, 15000);
  try { recevoir(JSON.parse(localStorage.getItem(CLE_O))); } catch { /* pas de copie */ }
  afficherOpti();
  for (const ms of [0, 1500]) setTimeout(() => { if (!contactO) { demande = 0; demander(); } }, ms);
})();
