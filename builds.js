'use strict';
// Écran Builds : monter un Moka imaginé, et comparer tout l'équipement. Données lues par opti.js, calculs dans builds-calcul.js. Rien n'est envoyé au jeu.
(() => {
  const O = window.OptiCalcul, B = window.BuildsCalcul, CLE_U = 'carte-moka-builds', { TYPES, stat, nomObjet, sansAccent, image } = window.Objets;
  const NOMS_D = { pv: 'PV', mana: 'Mana', regenMana: 'Régén. mana', energie: 'Énergie', regenEnergie: 'Régén. énergie', initiative: 'Initiative', butin: 'Bonus de butin' }, UNITE_D = { butin: ' %' };
  const GENRES = ['helmet', 'chest', 'belt', 'boot', 'amulet', 'ring'];
  let d = null, builds = [], actif = null, partageDe = null, quoi = 'tous', type = 'tous', tri = 'niveau', sens = 1;
  try { const g = JSON.parse(localStorage.getItem(CLE_U)); if (Array.isArray(g?.builds)) { builds = g.builds.filter((b) => b && typeof b.id === 'string' && (typeof b.moka === 'string' || b.perso?.base)); actif = g.actif; } } catch { /* aucun build gardé */ }
  const garder = () => { try { localStorage.setItem(CLE_U, JSON.stringify({ builds, actif })); } catch { annoncer('Build non enregistré : le stockage du navigateur est plein.'); } };

  // Sans Moka lu, seuls les persos créés de zéro ou reçus peuvent être calculés ; les autres restent gardés.
  const montrables = () => builds.filter((b) => b.perso || d.equipe.length);
  const courant = () => montrables().find((b) => b.id === actif) || montrables()[0] || (d.equipe.length ? null : provisoire);
  // Sans Moka ni build : un perso de départ, enregistré seulement si on y touche.
  const depart = () => ({ base: Object.fromEntries(O.STATS.map((s, i) => [s, i < 4 ? 38 : 37])) });
  const provisoire = { id: 'provisoire', nom: 'Perso 1', perso: depart(), niveau: 20, points: {}, pieces: Array(7).fill(null), runes: [], tirage: 'moyen' };
  // Un personnage créé de zéro commence au niveau 1, sans rien. Un build reçu garde le niveau et les stats de base du Moka d'origine.
  const mokaDe = (b) => (b.perso ? { id: 'perso', perso: true, nom: b.nom, niv: b.perso.niv || 1, points: b.perso.points || 0, runes: [], base: O.somme(b.perso.base, {}) } : d.equipe.find((m) => m.id === b.moka) || d.equipe[0]);
  // Une place garde « uid:… » pour un objet possédé (vrai tirage), l'identifiant d'une fiche du jeu, ou { id, stats } pour l'objet exact d'un build reçu.
  const ref = (o) => (o.uid ? `uid:${o.uid}` : o.id);
  const recu = (r) => { const f = d.fiches.find((x) => x.id === r.id); return f && { ...f, stats: r.stats, recu: true }; };
  const trouver = (r) => (r && typeof r === 'object' ? recu(r) : typeof r !== 'string' ? null : r.startsWith('uid:') ? d.sac.find((o) => o.uid === r.slice(4)) : d.fiches.find((f) => f.id === r)) || null;
  const piecesDe = (b) => O.PLACES.map((_, i) => trouver(b.pieces?.[i]));
  const runesConnues = () => new Map([...(d.toutesRunes || []), ...d.atelier, ...d.libres, ...d.equipe.flatMap((m) => m.runes)].map((r) => [r.id, r]));
  const changer = (x) => { const b = courant(); if (b === provisoire && !builds.includes(b)) { b.id = crypto.randomUUID(); builds.push(b); actif = b.id; } Object.assign(b, x, { conseil: false }); fermer(); /* modifié : il est à toi, un nouveau conseil ne l'écrase plus */ garder(); afficherBuilds(); };
  function porte(m) { const reste = d.sac.filter((o) => o.moka === m.id); return O.PLACES.map((t) => { const i = reste.findIndex((o) => o.type === t); return i < 0 ? null : ref(reste.splice(i, 1)[0]); }); }
  function nouveau(m, copie) {
    const b = copie ? { ...structuredClone(copie), nom: `${copie.nom} (copie)`, conseil: false } : { nom: `Build de ${m.nom}`, moka: m.id, niveau: m.niv, points: {}, pieces: porte(m), runes: m.runes.map((r) => r.id), tirage: 'moyen' };
    ajouter(b);
  }
  // Deux builds ne portent jamais le même nom : le suivant prend un numéro.
  function nomLibre(nom) { let n = nom; for (let i = 2; builds.some((b) => b.nom === n); i++) n = `${nom} ${i}`; return n; }
  function ajouter(b) { b.nom = nomLibre(b.nom); b.id = crypto.randomUUID(); builds.push(b); actif = b.id; garder(); afficherBuilds(); }
  // Départ équilibré, au total observé chez les Mokas beta.
  const creer = () => ajouter({ nom: `Perso ${builds.filter((b) => b.perso).length + 1}`, perso: depart(), niveau: 20, points: {}, pieces: Array(7).fill(null), runes: [], tirage: 'moyen' });
  const texteStats = (s) => O.STATS.filter((k) => s[k]).map((k) => `${stat(k)} ${s[k]}`).join(', ');
  const signe = (n) => (n > 0 ? `+${n}` : S(n));

  function tableauPrix() {
    const { groupes, lignes } = O.tableauPrix();
    return [h('h2', {}, 'Prix des points'), h('table', { class: 'u-prix' }, h('thead', {}, h('tr', {}, h('th', {}, 'Pour atteindre'), groupes.map((g) => h('th', { class: 'n' }, g.map(stat).join(', ').replace('Déf. physique, Déf. magique', 'défenses'))))),
      h('tbody', {}, lignes.map(([de, a, prix]) => h('tr', {}, h('th', { scope: 'row' }, de ? `${de} à ${a}` : `jusqu’à ${a}`), prix.map((p) => h('td', { class: `n ${p > 1 ? 'cher' : ''}` }, `${p} pt${p > 1 ? 's' : ''}`)))))),
    h('p', { class: 'note' }, 'Prix de chaque +1. Seule la stat de base compte, sans l’équipement. Relevé le 24/12/2026 ; au-delà de 500, on ne sait pas.')];
  }

  /* ---------- Simulateur ---------- */
  function simulateur() {
    const b = courant(), m = mokaDe(b), pieces = piecesDe(b), t = B.total(m, { ...b, pieces }), reel = B.total(m, { niveau: m.niv, points: {}, pieces: porte(m).map(trouver) });
    const stats = O.STATS.map((s) => {
      const plus = b.points?.[s] || 0, x = O.prix(s, t.base[s]), diff = m.perso ? 0 : t.stats[s] - reel.stats[s], poser = (n) => changer({ points: { ...b.points, [s]: Math.max(0, plus + n) } });
      const bouton = (n, txt, dire) => h('button', { type: 'button', 'data-f': `build:${s}:${n}`, 'aria-label': `${dire} en ${stat(s)}`, disabled: n < 0 && !plus, onclick: () => poser(n) }, txt);
      return h('tr', {}, h('th', { scope: 'row' }, stat(s)), h('td', { class: 'n' }, t.base[s], plus > 0 && h('span', { class: 'plus' }, ` (+${plus})`)), h('td', { class: 'n' }, t.equipement[s] ? `+${t.equipement[s]}` : ''), h('td', { class: 'n' }, h('b', {}, t.stats[s]), diff ? h('span', { class: diff > 0 ? 'plus' : 'o-prix cher' }, ` ${signe(diff)}`) : ''), h('td', {}, h('span', { class: `o-prix ${x > 1 ? 'cher' : ''}` }, `${x} pt${x > 1 ? 's' : ''}`)), h('td', {}, h('div', { class: 'pas' }, bouton(-1, '−', 'Retirer 1'), bouton(1, '+', 'Ajouter 1'), bouton(10, '+10', 'Ajouter 10'))));
    });
    const connues = runesConnues(), runes = (b.runes || []).filter((id) => connues.has(id)).slice(0, 6), autres = [...connues.values()].filter((r) => !runes.includes(r.id)).sort((x, y) => nomObjet(x).localeCompare(nomObjet(y), 'fr'));
    const ajout = h('select', { 'aria-label': 'Ajouter une rune', 'data-f': 'build:rune', onchange: (e) => e.target.value && changer({ runes: [...runes, e.target.value] }) }, h('option', { value: '' }, 'Ajouter une rune…'), autres.map((r) => h('option', { value: r.id }, `${nomObjet(r)}${O.peutPorter(r, t.base, t.niveau).ok ? '' : ' (pas encore portable)'}`)));
    const depart = b.perso && O.STATS.reduce((x, s) => x + m.base[s], 0);
    const champ = (nom, el) => h('label', {}, nom, el);
    const selMoka = h('select', { 'data-f': 'build:moka', onchange: (e) => { const x = d.equipe.find((v) => v.id === e.target.value); changer({ moka: x.id, niveau: x.niv, points: {}, pieces: porte(x), runes: x.runes.map((r) => r.id) }); } }, d.equipe.map((x) => h('option', { value: x.id }, `${x.nom}, niveau ${x.niv}`)));
    selMoka.value = m.id;
    const selTirage = h('select', { 'data-f': 'build:tirage', onchange: (e) => changer({ tirage: e.target.value }) }, [['min', 'au plus bas'], ['moyen', 'moyen'], ['max', 'parfait']].map(([k, n]) => h('option', { value: k }, n)));
    selTirage.value = b.tirage || 'moyen';
    return [h('div', { class: 'u-reglages' }, champ('Nom', h('input', { type: 'text', value: b.nom, maxlength: 40, 'data-f': 'build:nom', onchange: (e) => changer({ nom: e.target.value.trim() || `Build de ${m.nom}` }) })), m.perso ? '' : champ('Moka', selMoka),
      champ('Niveau simulé', h('input', { type: 'number', min: m.niv, max: 100, value: t.niveau, 'data-f': 'build:niveau', onchange: (e) => changer({ niveau: Math.max(m.niv, Math.min(100, Math.trunc(Number(e.target.value)) || m.niv)) }) })), champ('Tirage des objets non possédés', selTirage)),
    h('div', { class: 'barre-outils' }, h('button', { type: 'button', 'data-f': 'build:copie', onclick: () => nouveau(m, b) }, 'Dupliquer'), h('button', { type: 'button', 'data-f': 'build:partager', onclick: partager }, 'Partager'), h('button', { type: 'button', 'data-f': 'build:zero', onclick: () => changer({ niveau: m.niv, points: {}, pieces: porte(m), runes: m.runes.map((r) => r.id) }) }, m.perso ? 'Tout vider' : 'Repartir du vrai Moka'),
      builds.length > 1 && builds.includes(b) ? h('button', { type: 'button', class: 'btn d', 'data-f': 'build:suppr', onclick: () => { const i = builds.indexOf(b); builds.splice(i, 1); actif = builds[Math.max(0, i - 1)].id; garder(); afficherBuilds(); annoncer(`Build supprimé : ${b.nom}.`, () => { builds.splice(i, 0, b); actif = b.id; garder(); afficherBuilds(); }); } }, 'Supprimer') : ''),
    m.perso ? h('fieldset', { class: 'u-depart' }, h('legend', {}, m.niv > 1 ? `Stats de base du Moka d’origine, au niveau ${m.niv}` : 'Stats de départ, au niveau 1'), O.STATS.map((s) => champ(stat(s), h('input', { type: 'number', min: 0, max: m.niv > 1 ? 1000 : 150, value: m.base[s], 'data-f': `build:depart:${s}`, onchange: (e) => changer({ perso: { ...b.perso, base: { ...m.base, [s]: Math.max(0, Math.min(m.niv > 1 ? 1000 : 150, Math.trunc(Number(e.target.value)) || 0)) } } }) }))),
      m.niv > 1 ? '' : h('p', { class: `note ${depart > 300 ? 'trop' : ''}` }, `Total ${depart}. Repères : 280 pour un delta, 300 pour un beta.${depart > 300 ? ' Au-dessus, ce serait un Moka plus fort que ceux qu’on connaît.' : ''}`)) : '',
    h('div', { class: 'u-grille' },
      h('div', {}, h('h2', {}, 'Équipement'), h('ul', { class: 'u-places' }, O.PLACES.map((ty, i) => {
        const p = pieces[i], nom = p && nomObjet(p), trop = p && p.niveau > t.niveau;
        if (!p) return h('li', { class: 'libre-p' }, h('button', { type: 'button', class: 'choisir', 'data-f': `build:place:${i}`, onclick: () => { type = ty; afficherTable(); $('t-table').scrollIntoView({ block: 'center' }); $('t-table').focus({ preventScroll: true }); } }, `${propre(TYPES, ty) || ty} : choisir`));
        return h('li', {}, image(p.image, nom), h('div', {}, h('strong', {}, nom), h('small', {}, texteStats(B.statsPiece(p, b.tirage))), trop ? h('small', { class: 'non' }, `Demande le niveau ${p.niveau}`) : '', p.uid ? h('small', {}, p.moka && p.moka !== m.id ? `À toi, porté par ${d.equipe.find((x) => x.id === p.moka)?.nom || 'un autre'}` : 'À toi') : p.recu ? h('small', {}, 'Stats exactes reçues') : ''), h('button', { type: 'button', 'aria-label': `Retirer ${nom}`, 'data-f': `build:oter:${i}`, onclick: () => { const l = O.PLACES.map((_, k) => b.pieces?.[k] || null); l[i] = null; changer({ pieces: l }); } }, '×'));
      })), h('h2', {}, `Runes, ${runes.length} sur 6`), h('ul', { class: 'u-places' }, runes.map((id) => {
        const r = connues.get(id), nom = nomObjet(r), p = O.peutPorter(r, t.base, t.niveau), n = O.lancers(r, t.derivees);
        const manque = [p.niveau && `le niveau ${p.niveau}`, ...p.manques.map(([s, a, v]) => `${v - a} en ${stat(s)}`)].filter(Boolean);
        return h('li', {}, image(r.image, nom), h('div', {}, h('strong', {}, nom), h('small', {}, [r.mana && `${r.mana} mana`, r.energie && `${r.energie} énergie`].filter(Boolean).join(', ') || 'Gratuite', n != null && `, ${n} fois de suite`), manque.length ? h('small', { class: 'non' }, `Il manque ${enumerer(manque)}`) : ''), h('button', { type: 'button', 'aria-label': `Retirer ${nom}`, 'data-f': `build:oter-rune:${id}`, onclick: () => changer({ runes: runes.filter((x) => x !== id) }) }, '×'));
      }), runes.length < 6 ? h('li', { class: 'libre-p u-runes', style: { 'grid-template-columns': '1fr' } }, ajout) : '')),
      h('div', {}, h('h2', {}, 'Stats'), h('div', { id: 'u-budget', class: t.reste < 0 ? 'trop' : '', style: { background: t.reste < 0 ? 'var(--alerte-fond)' : '#e6eff1', 'border-radius': '10px', padding: '10px 12px', margin: '8px 0' } }, h('b', {}, `${t.cout} points utilisés sur ${t.dispo}`), t.reste < 0 ? ` : il faut le niveau ${B.niveauPour(m, t.cout)}` : t.reste ? `, reste ${t.reste}` : ''),
        h('table', { class: 'o-stats' }, h('thead', {}, h('tr', {}, h('th', {}, 'Stat'), h('th', { class: 'n' }, 'Base'), h('th', { class: 'n' }, 'Objets'), h('th', { class: 'n' }, 'Total'), h('th', {}, '+1'), h('th', {}, h('span', { class: 'vh' }, 'Modifier')))), h('tbody', {}, stats)),
        h('ul', { class: 'o-derivees' }, Object.entries(NOMS_D).map(([k, n]) => { const x = m.perso ? 0 : t.derivees[k] - reel.derivees[k]; return h('li', {}, n, h('b', {}, `${S(t.derivees[k]).replace('.', ',')}${UNITE_D[k] || ''}`, x ? h('i', { style: x < 0 ? { color: 'var(--alerte)' } : {} }, ` ${S(signe(x)).replace('.', ',')}`) : '')); })),
        m.perso ? '' : h('p', { class: 'note', style: { 'margin-top': '8px' } }, `En couleur : la différence avec ${m.nom} tel qu’il est aujourd’hui.`), tableauPrix()))];
  }

  /* ---------- Partage ---------- */
  function message(b) {
    const m = mokaDe(b), pieces = piecesDe(b), t = B.total(m, { ...b, pieces }), connues = runesConnues(), runes = (b.runes || []).filter((id) => connues.has(id)).map((id) => nomObjet(connues.get(id)));
    const objets = pieces.filter(Boolean).map(nomObjet);
    return [`**${b.nom}**, niveau ${t.niveau} (Moka Online)`, `Stats : ${texteStats(t.stats)}`, t.cout && `Points ajoutés : ${texteStats(b.points || {})}`, objets.length && `Équipement : ${objets.join(', ')}`, runes.length && `Runes : ${runes.join(', ')}`, 'À coller dans Builds, « + Coller un build » :', `\`${B.encoder(m, { ...b, niveau: t.niveau, pieces, runes: b.runes })}\``].filter(Boolean).join('\n');
  }
  const fermer = () => { $('u-partage').hidden = true; $('u-partage').replaceChildren(); };
  function panneau(titre, aide, zone, ...boutons) {
    $('u-partage').replaceChildren(h('label', { for: 'u-texte' }, titre), h('p', { class: 'note', id: 'u-aide', role: 'status' }, aide), zone, h('div', { class: 'u-boutons' }, ...boutons, h('button', { type: 'button', onclick: fermer }, 'Fermer')));
    $('u-partage').hidden = false; zone.focus();
  }
  async function partager() {
    const zone = h('textarea', { id: 'u-texte', rows: 8, readonly: true, 'aria-describedby': 'u-aide' });
    zone.value = message(courant());
    const copier = async () => { try { await navigator.clipboard.writeText(zone.value); ecrire($('u-aide'), 'Copié. Colle-le à un ami, sur Discord par exemple.'); } catch { zone.select(); ecrire($('u-aide'), 'Copie impossible ici. Le texte est sélectionné : fais Cmd + C ou Ctrl + C.'); } };
    panneau('Partager ce build', 'Copie ce message.', zone, h('button', { type: 'button', onclick: copier }, 'Copier'));
    await copier();
  }
  function coller() {
    const zone = h('textarea', { id: 'u-texte', rows: 5, placeholder: 'MOKA1.…', 'aria-describedby': 'u-aide' });
    panneau('Coller un build reçu', 'Colle le message entier ou seulement le code.', zone, h('button', { type: 'button', onclick: () => {
      const b = B.decoder(zone.value);
      if (!b) { ecrire($('u-aide'), 'Code illisible. Il commence par « MOKA1. » : vérifie qu’il est copié en entier.'); zone.focus(); return; }
      // Un objet inconnu, ou rangé à une mauvaise place, est retiré plutôt que compté de travers.
      const avant = b.pieces.filter(Boolean).length + b.runes.length, connues = runesConnues();
      b.pieces = b.pieces.map((p, i) => (trouver(p)?.type === O.PLACES[i] ? p : null)); b.runes = b.runes.filter((id) => connues.has(id));
      const perdus = avant - b.pieces.filter(Boolean).length - b.runes.length;
      ajouter(b); annoncer(`Build ajouté : ${b.nom}.${perdus ? ` ${perdus} objet${perdus > 1 ? 's ou runes inconnus retirés' : ' ou rune inconnu retiré'}.` : ''}`);
    } }, 'Ajouter ce build'));
  }

  /* ---------- Tableau ---------- */
  function etatObjet(f, recettes) {
    const n = d.sac.filter((o) => o.id === f.id).length, r = recettes?.find((x) => x.genre === 'equipement' && x.id === f.id);
    if (d.sans) return ['', 0];
    return n ? [`Tu en as ${n}`, 3] : r?.nb > 0 ? ['Fabricable', 2] : r ? ['Recette connue', 1] : ['À apprendre', 0];
  }
  function afficherTable() {
    const b = courant(), m = mokaDe(b), t = B.total(m, { ...b, pieces: piecesDe(b) }), recettes = window.OptiDonnees?.etatRecettes(), pris = new Set(b.pieces || []), q = sansAccent($('u-q').value.trim());
    for (const x of document.querySelectorAll('[data-u-quoi]')) x.setAttribute('aria-pressed', x.dataset.uQuoi === quoi);
    for (const x of $('u-types').children) x.setAttribute('aria-pressed', x.dataset.t === type);
    const source = quoi === 'sac' ? d.sac : d.fiches, lignes = source.filter((o) => (type === 'tous' || o.type === type) && (!$('u-niveau').checked || o.niveau <= t.niveau) && (!q || sansAccent(nomObjet(o)).includes(q))).map((o) => ({ o, nom: nomObjet(o), etat: quoi === 'sac' ? [o.moka ? `Porté par ${d.equipe.find((x) => x.id === o.moka)?.nom || '?'}` : 'Libre', o.moka ? 0 : 1] : etatObjet(o, recettes) }));
    const cle = { nom: (x) => x.nom, type: (x) => GENRES.indexOf(x.o.type), niveau: (x) => x.o.niveau, etat: (x) => x.etat[1] }[tri] || ((x) => B.valeur(x.o, tri));
    lignes.sort((x, y) => { const u = cle(x), v = cle(y); return (typeof u === 'string' ? u.localeCompare(v, 'fr') : u - v) * sens || x.o.niveau - y.o.niveau || x.nom.localeCompare(y.nom, 'fr'); });
    const cols = [['nom', 'Objet'], ['type', 'Type'], ['niveau', 'Niv.', 'n'], ...O.STATS.map((s) => [s, stat(s).replace('Déf. physique', 'Déf. phys.').replace('Déf. magique', 'Déf. mag.').replace('Intelligence', 'Intel.'), 'n']), ['etat', quoi === 'sac' ? 'Où' : 'Chez toi']];
    const trier = (k) => { if (tri === k) sens = -sens; else { tri = k; sens = ['nom', 'type', 'niveau'].includes(k) ? 1 : -1; } afficherTable(); };
    const mettre = (o) => { const l = O.PLACES.map((_, i) => b.pieces?.[i] || null), i = B.placePour(o.type, l); if (i < 0) return; l[i] = ref(o); changer({ pieces: l }); annoncer(`${nomObjet(o)} ajouté au build.`); };
    refaire($('u-table'), [h('thead', {}, h('tr', {}, cols.map(([k, n, c]) => h('th', { class: `${c || ''} ${tri === k ? 'tri' : ''}`, 'aria-sort': tri === k ? (sens > 0 ? 'ascending' : 'descending') : null }, h('button', { type: 'button', 'data-f': `table:${k}`, onclick: () => trier(k) }, n, tri === k ? (sens > 0 ? ' ↑' : ' ↓') : ''))), h('th', {}, h('span', { class: 'vh' }, 'Essayer')))),
      h('tbody', {}, lignes.length ? lignes.map(({ o, nom, etat }) => { const s = Array.isArray(o.stats) ? Object.fromEntries(o.stats.map(([k, a, z]) => [k, a === z ? S(a) : `${a} à ${z}`])) : o.stats, dedans = pris.has(ref(o));
        return h('tr', { class: `${dedans ? 'pris' : ''} ${o.niveau > t.niveau ? 'trop' : ''}` }, h('th', { scope: 'row' }, h('span', { class: 'objet' }, image(o.image, nom), nom)), h('td', {}, propre(TYPES, o.type) || lisible(o.type)), h('td', { class: 'n' }, o.niveau), O.STATS.map((k) => h('td', { class: `n ${tri === k ? 'tri' : ''}` }, s[k] ? S(s[k]) : '')), h('td', {}, h('span', { class: `u-etat ${etat[1] > 1 || (quoi === 'sac' && etat[1]) ? 'oui' : ''}` }, etat[0])), h('td', {}, dedans ? h('span', { class: 'u-etat' }, 'Dans le build') : h('button', { type: 'button', 'data-f': `mettre:${ref(o)}`, 'aria-label': `Mettre ${nom} dans le build`, onclick: () => mettre(o) }, 'Mettre'))); }) : h('tr', {}, h('td', { colspan: cols.length + 1 }, 'Aucun objet ne correspond.')))]);
    ecrire($('u-note'), `${lignes.length} objet${lignes.length > 1 ? 's' : ''}. ${quoi === 'sac' ? 'Stats exactes de tes objets.' : '« 6 à 10 » : la stat est tirée au hasard entre les deux. Le tri compare les milieux.'} En pâle : au-dessus du niveau simulé.`);
  }
  function afficherBuilds() {
    d = window.OptiDonnees?.pourBuilds() || null;
    const pret = d && d.fiches.length;
    document.querySelector('[aria-labelledby=t-table]').hidden = !pret;
    if (!pret) { ecrire($('u-resume'), d?.equipe.length ? 'Tes Mokas sont lus, mais pas la liste des équipements. Mets l’extension à jour, puis recharge le jeu.' : ATTENTE_JEU); $('u-builds').replaceChildren(); $('u-atelier').replaceChildren(); return; }
    if (!montrables().length && d.equipe.length) { nouveau(plusHaut()); return; }
    if (d.equipe.length) actif = courant().id;
    for (const x of document.querySelectorAll('[data-u-quoi=sac]')) x.hidden = !d.sac.length;
    ecrire($('u-resume'), 'Simulation : rien ne change dans le jeu. Tes builds sont gardés dans ce navigateur.');
    refaire($('u-builds'), [...(montrables().length ? montrables() : [courant()]).map((b) => h('button', { type: 'button', 'aria-pressed': b.id === courant().id ? 'true' : 'false', 'data-f': `builds:${b.id}`, onclick: () => { actif = b.id; garder(); afficherBuilds(); } }, b.nom)), !d.equipe.length ? '' : h('button', { type: 'button', 'data-f': 'builds:nouveau', onclick: () => { const m = mokaDe(courant()); nouveau(m.perso ? plusHaut() : m); } }, '+ Importer un Moka'), h('button', { type: 'button', 'data-f': 'builds:zero', onclick: creer }, '+ Créer de zéro'), h('button', { type: 'button', 'data-f': 'builds:coller', onclick: coller }, '+ Coller un build')]);
    if (partageDe !== actif) { fermer(); partageDe = actif; } // le message affiché est celui d'un autre build
    refaire($('u-atelier'), simulateur());
    afficherTable();
  }
  const plusHaut = () => [...d.equipe].sort((x, y) => y.niv - x.niv)[0];
  // Appelé par Opti : un seul build de conseil par Moka, remplacé à chaque essai pour ne pas encombrer la liste.
  window.Builds = { tester(x) {
    d = window.OptiDonnees.pourBuilds();
    const m = d.equipe.find((v) => v.id === x.moka);
    if (!m) return;
    builds = builds.filter((b) => !(b.conseil && b.moka === x.moka));
    location.hash = '#builds';
    ajouter({ ...x, conseil: true, niveau: m.niv, tirage: 'moyen' });
    scrollTo(0, 0);
  } };
  const visibleU = () => location.hash === '#builds';
  $('u-types').append(...[['tous', 'Tout'], ...GENRES.map((g) => [g, TYPES[g]])].map(([g, n]) => h('button', { type: 'button', 'data-t': g, onclick: () => { type = g; afficherTable(); } }, n)));
  for (const x of document.querySelectorAll('[data-u-quoi]')) x.onclick = () => { quoi = x.dataset.uQuoi; afficherTable(); };
  $('u-q').oninput = $('u-niveau').onchange = () => d && afficherTable();
  addEventListener('opti-maj', () => { if (visibleU()) afficherBuilds(); });
  addEventListener('hashchange', () => { if (visibleU()) afficherBuilds(); });
  addEventListener('DOMContentLoaded', () => { if (visibleU()) afficherBuilds(); });
})();
