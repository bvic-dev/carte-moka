'use strict';
// Inventaire : ce qu'on a, ce qu'on a déjà eu, et comment obtenir le reste. Fonctions pures, testées par node.
(() => {
  const A = typeof module !== 'undefined' && module.exports ? require('./ateliers-calcul.js') : globalThis.AteliersCalcul;
  const GENRE = { resource: 'ressource', equipment: 'equipement', rune: 'rune', meal: 'plat', dungeon_seal: 'sceau', seal: 'sceau' };
  const cle = (genre, id) => `${genre}:${id}`, tab = (v) => (Array.isArray(v) ? v : []);
  // Tous les objets connus : { cle, genre, id, nb, portes, dansLeJeu, … }. dansLeJeu = compté dans l'avancée.
  function rassembler({ inv, ateliers, opti, catalogue, runes }) {
    const m = new Map(), poser = (genre, id, x = {}) => { const k = cle(genre, id), v = m.get(k) || { cle: k, genre, id, nb: 0, portes: 0, dansLeJeu: false }; for (const [c, y] of Object.entries(x)) if (y != null) v[c] = y; m.set(k, v); return v; };
    for (const id of tab(catalogue)) poser('ressource', id, { dansLeJeu: true });
    for (const [id, effet] of Object.entries(runes || {})) poser('rune', id, { dansLeJeu: true, horsAtelier: true, effet });
    for (const r of [...tab(ateliers?.recettes), ...tab(ateliers?.inconnus)]) if (r.genre !== 'fonderie') poser(r.genre, r.id, { dansLeJeu: true, image: r.image, nom: r.nom, type: r.type, niveau: r.niveau, stats: r.stats });
    for (const r of tab(inv?.ressources)) poser('ressource', r.id, { dansLeJeu: true, nb: r.nb, image: r.image, rarete: r.rarete });
    for (const r of tab(inv?.sceaux)) poser('sceau', r.id, { dansLeJeu: true, nb: r.nb });
    for (const r of tab(inv?.plats)) poser('plat', r.id, { dansLeJeu: true }).nb += r.nb;
    for (const o of tab(opti?.sac)) { const v = poser('equipement', o.id, { image: o.image, type: o.type, niveau: o.niveau }); v.nb++; if (o.moka) v.portes++; }
    for (const r of tab(opti?.libres)) poser('rune', r.id, { image: r.image, nom: r.nom, type: r.type, niveau: r.niveau }).nb += r.nb;
    for (const r of tab(opti?.equipe).flatMap((x) => tab(x.runes))) { const v = poser('rune', r.id, { image: r.image, nom: r.nom, type: r.type, niveau: r.niveau }); v.nb++; v.portes++; }
    // Vendu par un joueur : l'objet existe, même absent de nos listes (nouvelle rune, par exemple). Il est montré, sans entrer dans l'avancée.
    for (const x of tab(inv?.marche?.offres)) if (GENRE[x.genre] && x.id) poser(GENRE[x.genre], x.id, { auMarche: true, ...(x.image && !m.get(cle(GENRE[x.genre], x.id))?.image ? { image: x.image } : {}) });
    return m;
  }
  // Preuves qu'un objet est déjà passé entre tes mains, en plus du sac : tes offres, tes caravanes, le butin découvert du Bestiaire.
  function preuves(objets, inv, bestiaire) {
    const l = new Set([...objets.values()].filter((o) => o.nb > 0).map((o) => o.cle));
    for (const x of [...tab(inv?.ventes), ...tab(inv?.caravanes).filter((c) => c.sens !== 'buyer' || c.etat === 'delivered')]) if (GENRE[x.genre] && x.id) l.add(cle(GENRE[x.genre], x.id));
    for (const b of tab(bestiaire?.pages).flatMap((p) => tab(p.butin))) if (b && GENRE[b.genre]) l.add(cle(GENRE[b.genre], b.id));
    return l;
  }
  // Prix à afficher : une monnaie qu'on peut payer d'abord, sinon la première.
  function prixPour(prix, monnaies) {
    const a = new Map(tab(monnaies).map((x) => [x.code, x.nb])), l = tab(prix).map(([code, n]) => ({ code, n, a: a.get(code) || 0, ok: (a.get(code) || 0) >= n }));
    return l.find((p) => p.ok) || l.sort((x, y) => y.a / y.n - x.a / x.n)[0] || null;
  }
  const RANGS = { fabriquer: 0, marche: 1, manque: 2, recolte: 3, butin: 3.5, combat: 4, chercher: 5, apprendre: 6, inconnu: 7 };
  const debut = (id) => String(id).split('_')[0];
  // Toutes les façons connues d'obtenir un objet, la plus rapide en premier.
  function pistes(o, { ateliers, inv, bestiaire, gisements = {}, biomes = {}, zones = {} }) {
    const l = [], stocks = Object.fromEntries(tab(inv?.ressources).map((r) => [r.id, r.nb]));
    const recette = tab(ateliers?.recettes).find((r) => r.id === o.id && (r.genre === o.genre || (o.genre === 'ressource' && r.genre === 'fonderie')));
    if (recette) { const e = A.evaluer(recette, stocks); l.push(e.nb && !recette.pasApprise ? { quoi: 'fabriquer', nb: e.nb } : { quoi: 'manque', manques: e.manques, verrou: recette.verrou === true, ...(recette.pasApprise ? { pasApprise: true } : {}), fonderie: recette.genre === 'fonderie' }); }
    const miennes = new Set(tab(inv?.ventes).map((v) => v.ref));
    const offres = tab(inv?.marche?.offres).filter((v) => GENRE[v.genre] === o.genre && v.id === o.id && !miennes.has(v.ref)).map((v) => ({ v, p: prixPour(v.prix, inv.monnaies) })).filter((x) => x.p).sort((x, y) => y.p.ok - x.p.ok || x.p.n - y.p.n);
    if (offres.length) l.push({ quoi: 'marche', prix: offres[0].p, trajet: offres[0].v.trajet, nb: offres.length });
    if (o.genre === 'ressource') {
      if (gisements[o.id]) l.push({ quoi: 'recolte', nb: gisements[o.id] });
      else if (biomes[o.id]?.length) l.push({ quoi: 'chercher', biomes: biomes[o.id] });
      // Le jeu cache le butin pas encore trouvé. On rapproche seulement les noms de même famille, chez un monstre qui a encore du butin caché.
      const m = tab(bestiaire?.pages).filter((p) => p.id && tab(p.butin).some((b) => !b) && (debut(p.id) === debut(o.id) || tab(p.butin).some((b) => b?.genre === 'resource' && debut(b.id) === debut(o.id))));
      if (m.length && !recette && !biomes[o.id]) l.push({ quoi: 'combat', monstres: m.map((p) => p.id) });
    }
    const lache = tab(bestiaire?.pages).filter((p) => p.id && tab(p.butin).some((b) => b && GENRE[b.genre] === o.genre && b.id === o.id)).map((p) => p.id);
    if (lache.length) l.push({ quoi: 'butin', monstres: lache });
    if (o.genre === 'rune' && Object.hasOwn(zones, o.id) && !lache.length) l.push({ quoi: 'combat', biome: zones[o.id], monstres: [] });
    if (!recette && !o.horsAtelier && o.dansLeJeu !== false && ['equipement', 'rune'].includes(o.genre)) l.push({ quoi: 'apprendre' });
    if (!l.length) l.push(o.horsAtelier ? { quoi: 'inconnu', rune: true } : { quoi: 'inconnu' });
    return l.sort((x, y) => RANGS[x.quoi] - RANGS[y.quoi]);
  }
  const api = { GENRE, RANGS, cle, rassembler, preuves, prixPour, pistes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.InventaireCalcul = api;
})();
