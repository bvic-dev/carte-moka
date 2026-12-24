'use strict';
// Ateliers : combien on peut fabriquer, et ce qu'il manque. Fonctions pures, testées par node.
(() => {
  // { nb: fabricables, part: avancée de 0 à 1, manques: [[ressource, manque, demandé, en stock]] }
  function evaluer(recette, stocks) {
    const l = recette.cout.map(([r, n]) => [r, n, Math.max(0, Number(stocks[r]) || 0)]);
    const nb = l.length ? Math.min(...l.map(([, n, s]) => Math.floor(s / n))) : 0;
    const voulu = l.reduce((t, [, n]) => t + n, 0), eu = l.reduce((t, [, n, s]) => t + Math.min(n, s), 0);
    return { nb: recette.verrou ? 0 : nb, part: voulu ? eu / voulu : 0, manques: l.filter(([, n, s]) => s < n).map(([r, n, s]) => [r, n - s, n, s]) };
  }
  // Fabricables d'abord, puis ceux à qui il manque le moins de choses.
  const comparer = (a, b) => (b.e.nb > 0) - (a.e.nb > 0) || (a.r.verrou === true) - (b.r.verrou === true) || (a.e.nb > 0 ? 0 : a.e.manques.length - b.e.manques.length || b.e.part - a.e.part);
  const api = { evaluer, comparer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.AteliersCalcul = api;
})();
