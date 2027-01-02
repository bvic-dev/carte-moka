'use strict';
// Groupes de monstres battus sur chaque map. Le jeu numérote les groupes d'un emplacement : 1, puis 2 quand le premier a été battu et remplacé…
// Forme gardée par map : { d: { emplacement: battus }, vu, avant?: { n, vu } }. « avant » : dernier total connu avant que le compteur reparte de plus bas.
(() => {
  const entier = (n) => Number.isSafeInteger(n) && n >= 0, date = (v) => (typeof v === 'string' && Date.parse(v)) || 0;
  const total = (f) => Object.values(f.d).reduce((s, n) => s + n, 0);
  // Relire une fiche venue d'ailleurs (stockage, sauvegarde) : tout ce qui n'est pas prévu disparaît, null si elle est illisible.
  function relire(f) {
    const d = f && typeof f.d === 'object' && f.d ? Object.entries(f.d) : [];
    if (!d.length || d.length > 20 || !date(f.vu) || d.some(([k, n]) => !/^\d{1,3}$/.test(k) || !entier(n))) return null;
    const a = f.avant;
    return { d: Object.fromEntries(d), vu: f.vu, ...(a && entier(a.n) && date(a.vu) ? { avant: { n: a.n, vu: a.vu } } : {}) };
  }
  function noter(ancien, groupes, vu) {
    const neuf = Array.isArray(groupes) && groupes.every(Array.isArray) ? relire({ d: Object.fromEntries(groupes), vu }) : null;
    if (!neuf) return ancien || null;
    if (!ancien) return neuf;
    if (date(ancien.vu) > date(vu)) return ancien;
    const baisse = Object.entries(neuf.d).some(([k, n]) => n < ancien.d[k]);
    const avant = baisse ? { n: total(ancien), vu: ancien.vu } : ancien.avant;
    return avant ? { ...neuf, avant } : neuf;
  }
  const PALIERS = [0, 1, 6, 16]; // aucun, 1 à 5, 6 à 15, 16 et plus
  const palier = (n) => PALIERS.findLastIndex((p) => n >= p);
  const classer = (par) => Object.entries(par).map(([cell, f]) => ({ cell, n: total(f), vu: f.vu })).sort((a, b) => b.n - a.n || date(b.vu) - date(a.vu));
  const api = { total, relire, noter, palier, classer, PALIERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.GroupesCalcul = api;
})();
