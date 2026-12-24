'use strict';
// Quêtes : ce qui est fini, en cours, à demander à un personnage. Fonctions pures, testées par node.
(() => {
  const tab = (v) => (Array.isArray(v) ? v : []);
  // connues : codes de toutes les quêtes du jeu ; histoire : codes de celles qu'un personnage donne.
  function classer(journal, connues, histoire) {
    const finies = tab(journal?.finies), faites = new Set(finies.map((q) => q.code)), actives = tab(journal?.actives).filter((q) => !faites.has(q.code)), encours = new Set(actives.map((q) => q.code));
    const toutes = new Set([...connues, ...faites, ...encours]), reste = [...toutes].filter((c) => !faites.has(c) && !encours.has(c));
    return { total: toutes.size, finies, actives: [...actives].sort((a, b) => prete(b) - prete(a) || b.part - a.part), aDemander: reste.filter((c) => histoire.includes(c)), aVenir: reste.filter((c) => !histoire.includes(c)) };
  }
  const prete = (q) => q.etat === 'claimable' || q.part >= 100;
  // Arbres Écho : un par biome. zaaps : cases réveillées ; biomeDe : biome d'une case.
  function arbres(biomes, zaaps, biomeDe) {
    const eveilles = new Set(tab(zaaps).map((z) => biomeDe(z.cell)).filter(Boolean));
    return { total: biomes.length, eveilles: biomes.filter((b) => eveilles.has(b)).length, manquants: biomes.filter((b) => !eveilles.has(b)) };
  }
  const api = { classer, prete, arbres };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.QuetesCalcul = api;
})();
