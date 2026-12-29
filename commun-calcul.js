'use strict';
// Le savoir commun : ce que les joueurs ont découvert et que tout le monde peut voir, sans extension. Fonctions pures, testées par node.
// Rien de personnel : ni Moka, ni sac, ni quantité possédée, ni pseudo. Les fichiers reçus d'inconnus passent tous par nettoyer().
(() => {
  const FORMAT = 'carte-moka-decouvertes';
  const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), tab = (v) => (Array.isArray(v) ? v : []), objets = (v) => tab(v).filter((x) => x && typeof x === 'object' && !Array.isArray(x));
  const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,60}$/.test(v) ? v : null), cell = (v) => (typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v) ? v : null);
  const mot = (v, n = 60) => (typeof v === 'string' && v.length <= n && !/[<>{}\\]/.test(v) ? v : null), chemin = (v) => (typeof v === 'string' && v.length < 160 && /^[\w./-]+\.(webp|png|svg)$/.test(v) && !v.includes('..') ? v : null);
  const n = (v, max = 1e5) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(0, Math.min(max, Number(v))) : 0), jour = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v) ? v.slice(0, 10) : null);
  const paires = (v, k = 2) => tab(v).filter((x) => Array.isArray(x) && id(x[0])).slice(0, 30).map((x) => [x[0], ...x.slice(1, k).map((y) => n(y))]);
  const GENRES = ['equipement', 'rune', 'sceau', 'plat', 'fonderie'], BUTIN = ['resource', 'rune', 'equipment', 'meal', 'dungeon_seal', 'seal'];

  const fiche = (f) => { const x = objet(f); return !f ? null : { type: id(x.type), niveau: n(x.niveau, 200) || null, stats: paires(x.stats, 3), mana: n(x.mana, 999), energie: n(x.energie, 999), prerequis: paires(x.prerequis) }; };
  const recette = (r) => ({ genre: r.genre, id: r.id, cout: paires(r.cout).filter(([, q]) => q > 0), image: chemin(r.image), type: id(r.type), niveau: n(r.niveau, 200) || null,
    ...(r.stats ? { stats: paires(r.stats, 3) } : {}), ...(r.genre === 'rune' ? { mana: n(r.mana, 999), energie: n(r.energie, 999), prerequis: paires(r.prerequis) } : {}),
    ...(r.genre === 'plat' ? { donne: n(r.donne, 99) || 1, effet: id(r.effet), duree: n(r.duree) || null, niveauCuisine: n(r.niveauCuisine, 99) } : {}), ...(r.genre === 'fonderie' ? { donne: n(r.donne, 99) || 1, duree: n(r.duree) || null, batiment: n(r.batiment, 99) || null } : {}) });
  const rune = (r) => ({ id: r.id, type: id(r.type), niveau: n(r.niveau, 200) || 1, mana: n(r.mana, 999), energie: n(r.energie, 999), portee: n(r.portee, 999), cible: id(r.cible), image: chemin(r.image), prerequis: paires(r.prerequis),
    effets: objets(r.effets).slice(0, 10).map((e) => ({ type: id(e.type), valeur: Number.isFinite(e.valeur) ? Math.max(-999, Math.min(999, e.valeur)) : null, element: id(e.element), statut: id(e.statut), duree: n(e.duree, 99) || null, chance: Number.isFinite(e.chance) ? Math.max(0, Math.min(1, e.chance)) : null })) });
  const gain = (g) => ({ genre: id(g.genre), id: id(g.id), nom: mot(g.nom), nb: n(g.nb) || null, image: chemin(g.image) });
  const parCle = (l, cle) => [...new Map(l.map((x) => [cle(x), x])).values()];

  // Tout relire, tout borner : ce qui n'est pas prévu disparaît. Rend null si ce n'est pas un fichier de découvertes.
  function nettoyer(b) {
    if (!b || b.format !== FORMAT || b.version !== 1) return null;
    const l = objet(b.lieux), p = {};
    for (const [r, v] of Object.entries(objet(b.prerequis)).slice(0, 200)) if (id(r) && v) p[r] = { metier: n(v.metier, 99), stat1: id(v.stat1), min1: n(v.min1), stat2: id(v.stat2), min2: n(v.min2), endurance: n(v.endurance) };
    const faune = {};
    for (const [bi, m] of Object.entries(objet(b.faune)).slice(0, 100)) if (id(bi)) for (const [k, v] of Object.entries(objet(m)).slice(0, 100)) if (id(k) && Array.isArray(v)) (faune[bi] ||= {})[k] = [n(v[0], 200), n(v[1], 200)];
    const images = {}; for (const [r, c] of Object.entries(objet(b.images)).slice(0, 500)) if (id(r) && chemin(c)) images[r] = c;
    const gains = {}; for (const [q, g] of Object.entries(objet(b.gains)).slice(0, 300)) if (id(q)) gains[q] = objets(g).slice(0, 12).map(gain);
    return {
      format: FORMAT, version: 1, le: jour(b.le),
      ...(typeof b.pseudo === 'string' && b.pseudo.trim() ? { pseudo: b.pseudo.replace(/[\p{C}<>]/gu, '').trim().slice(0, 40) } : {}), // écrit par le joueur, pour le mur
      lieux: {
        zaaps: parCle(objets(l.zaaps).filter((z) => cell(z.cell)).map((z) => ({ cell: z.cell, ...(id(z.code) ? { code: z.code } : {}) })), (z) => z.cell).slice(0, 200),
        villages: parCle(objets(l.villages).filter((v) => cell(v.cell)).map((v) => ({ cell: v.cell })), (v) => v.cell).slice(0, 200),
        pnj: parCle(objets(l.pnj).filter((x) => cell(x.cell) && mot(x.nom)).map((x) => ({ cell: x.cell, nom: x.nom, ...(mot(x.quete, 200) ? { quete: x.quete } : {}) })), (x) => x.nom).slice(0, 200),
        gisements: parCle(objets(l.gisements).filter((g) => cell(g.id) && cell(g.cell) && id(g.resource) && jour(g.vu)).map((g) => ({ id: g.id, cell: g.cell, resource: g.resource, vu: jour(g.vu), reste: n(g.reste) })), (g) => g.id).slice(0, 5000),
      },
      faune, images, gains, prerequis: p,
      bestiaire: objets(b.bestiaire).filter((x) => id(x.id)).slice(0, 300).map((x) => ({ rang: n(x.rang, 999), id: x.id, nom: mot(x.nom), image: chemin(x.image), butin: tab(x.butin).slice(0, 60).map((o) => (o && id(o.id) && BUTIN.includes(o.genre) ? { genre: o.genre, id: o.id, nom: mot(o.nom), image: chemin(o.image), fiche: fiche(o.fiche) } : null)) })),
      recettes: parCle(objets(b.recettes).filter((r) => id(r.id) && GENRES.includes(r.genre) && tab(r.cout).length).map(recette), (r) => `${r.genre}:${r.id}`).slice(0, 1000),
      inconnus: parCle(objets(b.inconnus).filter((r) => id(r.id) && ['equipement', 'rune'].includes(r.genre)).map((r) => ({ ...recette({ ...r, cout: [] }) })), (r) => `${r.genre}:${r.id}`).slice(0, 1000),
      runes: parCle(objets(b.runes).filter((r) => id(r.id)).map(rune), (r) => r.id).slice(0, 500),
      fiches: parCle(objets(b.fiches).filter((f) => id(f.id)).map((f) => ({ id: f.id, type: id(f.type), niveau: n(f.niveau, 200) || 1, image: chemin(f.image), stats: paires(f.stats, 3) })), (f) => f.id).slice(0, 1000),
    };
  }
  const VIDE = () => nettoyer({ format: FORMAT, version: 1 });

  // Ce qu'un joueur a découvert, sans rien de lui. Entrées : les copies gardées par le site.
  function extraire({ carte, bestiaire, ateliers, opti, quetes, prerequis }, le) {
    const o = objet(opti), c = objet(carte);
    return nettoyer({
      format: FORMAT, version: 1, le,
      lieux: { zaaps: c.zaaps, villages: c.villages, pnj: c.pnj, gisements: objets(c.ajouts).filter((g) => !objet(c.epuises)[g.id] || String(g.vu) > String(c.epuises[g.id])) },
      faune: c.faune, images: objet(ateliers).images,
      gains: Object.fromEntries(objets(objet(objet(quetes).journal).finies).map((q) => [q.code, q.gains])),
      prerequis: Object.fromEntries(Object.entries(objet(prerequis)).map(([r, v]) => [r, tab(objet(v).vus).at(-1)])),
      bestiaire: objet(bestiaire).pages, recettes: objet(ateliers).recettes, inconnus: objet(ateliers).inconnus,
      runes: [...objets(o.atelier), ...objets(o.libres), ...objets(o.equipe).flatMap((m) => objets(m.runes))], fiches: o.fiches,
    });
  }

  const cleB = (o) => `${o.genre}:${o.id}`;
  // Butin d'un monstre : tout ce qui est connu des deux côtés, puis autant de cases vides que le plus grand livre en annonce.
  function unirButin(a, b) { const l = parCle([...tab(a), ...tab(b)].filter(Boolean), cleB); return [...l, ...Array(Math.max(0, Math.max(tab(a).length, tab(b).length) - l.length)).fill(null)]; }

  // Ajoute les découvertes d'un fichier au savoir commun. Rien de connu n'est remplacé, sauf un gisement revu plus tard et des niveaux élargis.
  function fusionner(base, ajout) {
    const a = base || VIDE(), b = ajout, clef = (l, m, cle) => { const vus = new Set(l.map(cle)); return [...l, ...m.filter((x) => !vus.has(cle(x)))]; }, r = {};
    const gis = new Map(a.lieux.gisements.map((g) => [g.id, g])); for (const g of b.lieux.gisements) if (!gis.has(g.id) || gis.get(g.id).vu < g.vu) gis.set(g.id, g);
    r.lieux = { zaaps: clef(a.lieux.zaaps, b.lieux.zaaps, (z) => z.cell), villages: clef(a.lieux.villages, b.lieux.villages, (v) => v.cell), pnj: clef(a.lieux.pnj, b.lieux.pnj, (p) => p.nom), gisements: [...gis.values()] };
    r.faune = structuredClone(a.faune);
    for (const [bi, m] of Object.entries(b.faune)) for (const [k, [x, y]] of Object.entries(m)) { const v = (r.faune[bi] ||= {})[k]; r.faune[bi][k] = v ? [Math.min(v[0], x), Math.max(v[1], y)] : [x, y]; }
    const pages = new Map(a.bestiaire.map((p) => [p.id, p]));
    for (const p of b.bestiaire) { const v = pages.get(p.id); pages.set(p.id, v ? { ...v, image: v.image || p.image, butin: unirButin(v.butin, p.butin) } : p); }
    r.bestiaire = [...pages.values()].sort((x, y) => x.rang - y.rang);
    const cleR = (x) => `${x.genre}:${x.id}`; r.recettes = clef(a.recettes, b.recettes, cleR);
    const faites = new Set(r.recettes.map(cleR)); r.inconnus = clef(a.inconnus, b.inconnus, cleR).filter((x) => !faites.has(cleR(x)));
    r.runes = clef(a.runes, b.runes, (x) => x.id); r.fiches = clef(a.fiches, b.fiches, (x) => x.id);
    r.images = { ...b.images, ...a.images }; r.gains = { ...b.gains, ...a.gains }; r.prerequis = { ...b.prerequis, ...a.prerequis };
    return { format: FORMAT, version: 1, le: [a.le, b.le].filter(Boolean).sort().at(-1) || null, ...r };
  }

  // Ce que « moi » sait et que le site ignore : [{ quoi, id, … }]. Les gisements bougent : comptés à part, ils ne déclenchent pas d'annonce.
  function trouvailles(commun, moi, connus = {}) {
    const a = commun || VIDE(), l = [], ajouter = (quoi, x) => l.push({ quoi, ...x }), absents = (m, k, cle) => { const vus = new Set(k.map(cle)); return m.filter((x) => !vus.has(cle(x))); };
    for (const z of absents(moi.lieux.zaaps, a.lieux.zaaps, (x) => x.cell)) ajouter('zaap', { cell: z.cell });
    for (const v of absents(moi.lieux.villages, a.lieux.villages, (x) => x.cell)) ajouter('village', { cell: v.cell });
    for (const p of absents(moi.lieux.pnj, a.lieux.pnj, (x) => x.nom)) ajouter('pnj', { cell: p.cell, nom: p.nom });
    const pages = new Map(a.bestiaire.map((p) => [p.id, p]));
    for (const p of moi.bestiaire) { const v = pages.get(p.id); if (!v) ajouter('monstre', { id: p.id }); for (const o of absents(p.butin.filter(Boolean), tab(v?.butin).filter(Boolean), cleB)) ajouter('butin', { monstre: p.id, id: o.id, genre: o.genre }); }
    for (const r of absents(moi.recettes, a.recettes, (x) => `${x.genre}:${x.id}`)) ajouter('recette', { id: r.id, genre: r.genre });
    for (const r of absents(moi.runes, a.runes, (x) => x.id)) ajouter('rune', { id: r.id });
    for (const f of absents(moi.fiches, a.fiches, (x) => x.id)) ajouter('equipement', { id: f.id });
    for (const [b, m] of Object.entries(moi.faune)) for (const k of Object.keys(m)) if (!a.faune[b]?.[k] && !connus.faune?.(b, k)) ajouter('lieu', { biome: b, monstre: k });
    for (const r of Object.keys(moi.prerequis)) if (!a.prerequis[r] && !connus.prerequis?.(r)) ajouter('prerequis', { id: r });
    return { liste: l, gisements: absents(moi.lieux.gisements, a.lieux.gisements, (g) => g.id).length };
  }

  /* ---------- Vues : le savoir commun, avec ce qui est à toi par-dessus ---------- */
  const usagesDe = (recettes) => { const u = {}; for (const r of recettes) if (r.genre !== 'fonderie') for (const [x, q] of r.cout) (u[x] ||= []).push([r.genre, r.id, q]); return u; };
  function vueBestiaire(commun, perso) {
    if (!commun?.bestiaire?.length) return perso;
    if (!perso) return { le: 0, erreur: null, sans: true, pages: commun.bestiaire.map((p) => ({ ...p, battus: null, victoires: 0 })), usages: usagesDe(commun.recettes), stocks: {} };
    const parId = new Map(commun.bestiaire.map((p) => [p.id, p])), parRang = new Map(commun.bestiaire.map((p) => [p.rang, p])), vus = new Set();
    const pages = perso.pages.map((p) => {
      const c = parId.get(p.id) || (!p.id ? parRang.get(p.rang) : null);
      if (!c) return p;
      vus.add(c.id);
      const miens = new Set(p.butin.filter(Boolean).map(cleB));
      return { ...p, id: p.id || c.id, nom: p.nom || c.nom, image: p.image || c.image, butin: unirButin(p.butin, c.butin).map((o) => (o && !miens.has(cleB(o)) ? { ...o, pasEu: true } : o)) };
    });
    const usages = usagesDe(commun.recettes); for (const [r, l] of Object.entries(perso.usages)) usages[r] = parCle([...tab(l), ...(usages[r] || [])], (x) => `${x[0]}:${x[1]}`);
    return { ...perso, pages: [...pages, ...commun.bestiaire.filter((p) => !vus.has(p.id)).map((p) => ({ ...p, battus: 0, victoires: 0, butin: p.butin.map((o) => o && { ...o, pasEu: true }) }))], usages };
  }
  function vueAteliers(commun, perso) {
    if (!commun?.recettes?.length) return perso;
    const cle = (r) => `${r.genre}:${r.id}`;
    if (!perso) return { le: 0, erreur: null, sans: true, recettes: commun.recettes, inconnus: commun.inconnus, totaux: {}, possede: {}, stocks: {}, images: commun.images };
    const miennes = new Set(perso.recettes.map(cle)), autres = commun.recettes.filter((r) => !miennes.has(cle(r))).map((r) => ({ ...r, pasApprise: true })), sues = new Set([...miennes, ...autres.map(cle)]);
    return { ...perso, recettes: [...perso.recettes, ...autres], inconnus: tab(perso.inconnus).filter((r) => !sues.has(cle(r))), images: { ...commun.images, ...perso.images } };
  }
  function vueOpti(commun, perso) {
    if (!commun?.fiches?.length) return perso;
    if (!perso) return { le: 0, erreur: null, sans: true, equipe: [], sac: [], libres: [], atelier: commun.runes, fiches: commun.fiches };
    const f = new Set(perso.fiches.map((x) => x.id)), r = new Set(perso.atelier.map((x) => x.id));
    return { ...perso, fiches: [...perso.fiches, ...commun.fiches.filter((x) => !f.has(x.id))], toutesRunes: [...perso.atelier, ...commun.runes.filter((x) => !r.has(x.id))] };
  }

  const api = { FORMAT, VIDE, nettoyer, extraire, fusionner, trouvailles, vueBestiaire, vueAteliers, vueOpti, usagesDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.CommunCalcul = api;
})();
