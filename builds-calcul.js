'use strict';
// Builds : total d'un Moka imaginé (niveau, points, équipement, runes). Fonctions pures, testées par node.
(() => {
  const O = typeof module !== 'undefined' && module.exports ? require('./opti-calcul.js') : globalThis.OptiCalcul;
  const POINTS_PAR_NIVEAU = 12; // vérifié sur 7 Mokas
  // Stats d'une pièce : tirage réel si on la possède, sinon le bas, le milieu ou le haut de ses plages.
  function statsPiece(piece, tirage = 'moyen') {
    if (!piece) return {};
    if (!Array.isArray(piece.stats)) return piece.stats;
    return Object.fromEntries(piece.stats.map(([s, a, b]) => [s, tirage === 'min' ? a : tirage === 'max' ? b : Math.round((a + b) / 2)]));
  }
  // build : { niveau, points: { stat: plus }, pieces: [7 pièces ou null], tirage }
  function total(moka, build) {
    const niveau = Math.max(moka.niv, build.niveau || moka.niv), base = Object.fromEntries(O.STATS.map((s) => [s, moka.base[s] + Math.max(0, build.points?.[s] || 0)]));
    const cout = O.STATS.reduce((t, s) => t + O.cout(s, moka.base[s], base[s]), 0), dispo = moka.points + (niveau - moka.niv) * POINTS_PAR_NIVEAU;
    const equipement = (build.pieces || []).reduce((t, p) => O.somme(t, statsPiece(p, build.tirage)), O.somme({}, {})), stats = O.somme(base, equipement);
    return { niveau, base, equipement, stats, derivees: O.derivees(stats, niveau), cout, dispo, reste: dispo - cout };
  }
  // Niveau à partir duquel les points suffisent.
  const niveauPour = (moka, cout) => moka.niv + Math.max(0, Math.ceil((cout - moka.points) / POINTS_PAR_NIVEAU));
  // Place où ranger une pièce : la première libre de son type, sinon la première.
  function placePour(type, pieces) { const l = O.PLACES.map((t, i) => [t, i]).filter(([t]) => t === type).map(([, i]) => i); return l.find((i) => !pieces[i]) ?? l[0] ?? -1; }
  // Valeur de tri : milieu de la plage, ou tirage réel.
  const valeur = (o, s) => statsPiece({ stats: Array.isArray(o.stats) ? o.stats.map(([k, a, b]) => [k, (a + b) / 2, (a + b) / 2]) : o.stats }, 'max')[s] || 0;
  /* Partage : un build tient dans un code à coller n'importe où. Rien ne passe par un serveur.
     Le code reçu vient d'un inconnu : tout est relu, borné, et ce qui n'est pas prévu est ignoré. */
  const entier = (v, min, max) => Math.max(min, Math.min(max, Math.trunc(Number(v)) || 0));
  const estId = (v) => typeof v === 'string' && /^[a-z0-9_]{1,60}$/.test(v);
  const TIRAGES = ['min', 'moyen', 'max'];
  // Les stats exactes d'un objet possédé voyagent avec lui : [id, rang de la stat, valeur, …].
  function encoder(moka, build) {
    const pieces = O.PLACES.map((_, i) => { const p = build.pieces?.[i]; return !p ? 0 : Array.isArray(p.stats) ? p.id : [p.id, ...O.STATS.flatMap((s, k) => (p.stats[s] ? [k, p.stats[s]] : []))]; });
    const x = { n: String(build.nom || 'Build').slice(0, 40), l: build.niveau || moka.niv, d: moka.niv, r: moka.points, b: O.STATS.map((s) => moka.base[s]), p: O.STATS.map((s) => build.points?.[s] || 0), o: pieces, u: (build.runes || []).slice(0, 6), t: Math.max(0, TIRAGES.indexOf(build.tirage || 'moyen')) };
    return `MOKA1.${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  }
  // Accepte le message entier : le code est retrouvé dedans. Rend null si rien n'est lisible.
  function decoder(texte) {
    const c = /MOKA1\.([\w-]{20,6000})/.exec(String(texte).slice(0, 20000))?.[1];
    if (!c) return null;
    let x;
    try { x = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), (k) => k.charCodeAt(0)))); } catch { return null; }
    if (!x || !Array.isArray(x.b) || !Array.isArray(x.p) || !Array.isArray(x.o) || !Array.isArray(x.u)) return null;
    const parStat = (l, max) => Object.fromEntries(O.STATS.map((s, i) => [s, entier(l[i], 0, max)])), niv = entier(x.d, 1, 100);
    const piece = (v) => {
      if (estId(v)) return v;
      if (!Array.isArray(v) || !estId(v[0])) return null;
      const stats = {};
      for (let i = 1; i + 1 < v.length && i < 17; i += 2) if (Number.isInteger(v[i]) && O.STATS[v[i]]) stats[O.STATS[v[i]]] = entier(v[i + 1], -500, 500);
      return { id: v[0], stats };
    };
    return { nom: (typeof x.n === 'string' && x.n.trim().slice(0, 40)) || 'Build reçu', perso: { niv, points: entier(x.r, 0, 5000), base: parStat(x.b, 1000) }, niveau: entier(x.l, niv, 100), points: parStat(x.p, 1000), pieces: O.PLACES.map((_, i) => piece(x.o[i])), runes: [...new Set(x.u.filter(estId))].slice(0, 6), tirage: (Number.isInteger(x.t) && TIRAGES[x.t]) || 'moyen' };
  }
  const api = { encoder, decoder, POINTS_PAR_NIVEAU, statsPiece, total, niveauPour, placePour, valeur };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.BuildsCalcul = api;
})();
