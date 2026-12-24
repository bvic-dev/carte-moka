'use strict';
// Prérequis de récolte : ce qui manque à un Moka. Fonctions pures, testées par node.
(() => {
  const CLES = { strength: ['Strength', 'Force'], intelligence: ['Intelligence', 'Intelligence'], agility: ['Agility', 'Agilité'], luck: ['Luck', 'Chance'], wisdom: ['Wisdom', 'Sagesse'], health_point: ['HealthPoint', 'Vitalité'] };
  // Retrouvée en comparant 7 Mokas à l'aperçu du jeu : estimation, le jeu ne publie pas la formule.
  const endurance = (s) => Math.round((0.5 * (s.HealthPoint || 0) + 0.3 * (s.PhysicalDefense || 0) + 0.2 * (s.MagicDefense || 0)) * 10) / 10;
  // [[nom, ce qu'il a, minimum]] ; vide : il peut y aller.
  function manques(stats, niveau, p) {
    const l = [['niveau de métier', niveau || 0, p.metier], [CLES[p.stat1]?.[1] || p.stat1, stats[CLES[p.stat1]?.[0]] || 0, p.min1], [CLES[p.stat2]?.[1] || p.stat2, stats[CLES[p.stat2]?.[0]] || 0, p.min2], ['endurance', endurance(stats), p.endurance]];
    return l.filter(([, a, min]) => a < min);
  }
  // Points de stats qu'il faudrait, à peu près : 1 d'endurance coûte 2 en Vitalité. Un niveau de métier ne s'achète pas.
  const effort = (l) => l.reduce((t, [n, a, min]) => t + (min - a) * (n === 'endurance' ? 2 : n === 'niveau de métier' ? 1000 : 1), 0);
  const nomStat = (s) => CLES[s]?.[1] || s || '';
  const api = { endurance, manques, effort, nomStat };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.PrerequisCalcul = api;
})();
