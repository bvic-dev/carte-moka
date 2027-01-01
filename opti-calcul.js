'use strict';
// Opti : prix des points, stats dérivées, affinité des runes, répartition de l'équipement. Fonctions pures, testées par node.
// La formule de dégâts du jeu est inconnue : tout ce qui classe est notre choix, jamais une prévision de dégâts.
(() => {
  const STATS = ['health_point', 'strength', 'intelligence', 'agility', 'luck', 'wisdom', 'physical_defense', 'magic_defense'];
  // Prix de +1, simulé sur le serveur le 24/12/2026 : [jusqu'à, prix]. Stat de base, équipement non compris.
  const CHER = [[150, 1], [200, 2], [300, 3], [400, 4], [500, 5]], MOYEN = [[200, 1], [300, 2], [500, 3]], PLAT = [[500, 1]];
  const PALIERS = { strength: CHER, intelligence: CHER, agility: CHER, luck: MOYEN, wisdom: MOYEN, health_point: PLAT, physical_defense: PLAT, magic_defense: PLAT };
  const prix = (stat, valeur) => (PALIERS[stat].find(([max]) => valeur < max) || PALIERS[stat].at(-1))[1]; // pour passer de valeur à valeur + 1
  function cout(stat, de, a) { let t = 0; for (let v = de; v < a; v++) t += prix(stat, v); return t; }
  // Les mêmes prix en tableau, pour Builds : stats au même prix ensemble, puis [de, à, prix par groupe]. « à » est la valeur atteinte.
  function tableauPrix() {
    const groupes = [CHER, MOYEN, PLAT].map((p) => Object.keys(PALIERS).filter((s) => PALIERS[s] === p)), bornes = [...new Set([CHER, MOYEN, PLAT].flat().map(([max]) => max))].sort((a, b) => a - b);
    return { groupes, lignes: bornes.map((max, i) => [i ? bornes[i - 1] + 1 : 0, max, groupes.map(([s]) => prix(s, max - 1))]) };
  }
  function gain(stat, de, points) { let v = de, p = points; while (p >= prix(stat, v)) { p -= prix(stat, v); v++; } return { plus: v - de, reste: p }; }

  const somme = (a, b) => Object.fromEntries(STATS.map((s) => [s, (a[s] || 0) + (b?.[s] || 0)]));
  // Bonus de butin en % : +0,5 par point de Chance, plafonné à +200 (trois fois le taux de base) à 400 de Chance. Formule du jeu, 29/12/2026.
  const bonusButin = (chance) => Math.min(Math.max(chance, 0) / 2, 200);
  // Formules d'affichage du jeu (analyse-donnees.md, section E).
  function derivees(s, niv) {
    const i = s.agility + s.luck / 2;
    return { pv: Math.round(s.health_point + 2 * niv + (s.physical_defense + s.magic_defense) / 10), mana: Math.round(s.intelligence + s.wisdom / 2), regenMana: Math.round(0.4 * (s.wisdom + s.intelligence / 2)), energie: Math.round(s.strength + s.agility / 2), regenEnergie: Math.round(0.4 * (s.agility + s.strength / 2)), initiative: Math.round(i <= 120 ? i : 120 + 0.4 * (i - 120)), butin: Math.round(10 * bonusButin(s.luck)) / 10 };
  }
  // Pour porter une rune, le jeu compare les valeurs affichées sur la fiche, arrondies, sans l'équipement (depuis la mise à jour du 24/12/2026 au soir).
  function pourPrerequis(s, niv) {
    const d = derivees(s, niv);
    return { ...s, health: d.pv, mana: d.mana, energy: d.energie, mana_regen: d.regenMana, energy_regen: d.regenEnergie, initiative: d.initiative };
  }
  // { ok, niveau: niveau manquant, manques: [[stat, a, demandé]], points: prix pour y arriver, ou null si on ne sait pas }
  function peutPorter(rune, base, niv) {
    const v = pourPrerequis(base, niv), manques = rune.prerequis.filter(([s, n]) => (v[s] ?? 0) < n).map(([s, n]) => [s, v[s] ?? 0, n]);
    let points = 0;
    for (const [s, a, n] of manques) { const stat = s === 'health' ? 'health_point' : s; if (points == null || !PALIERS[stat]) points = null; else points += cout(stat, base[stat], base[stat] + n - a); }
    return { ok: !manques.length && !(rune.niveau > niv), niveau: rune.niveau > niv ? rune.niveau : null, manques, points };
  }

  // Profils : ce qu'on cherche à renforcer. Poids choisis par nous, affichés au joueur.
  const PROFILS = {
    feu: { nom: 'Magie, Feu', stat: 'intelligence', poids: { intelligence: 3, wisdom: 1.5, luck: 1, health_point: 0.6 } },
    terre: { nom: 'Physique, Terre', stat: 'strength', poids: { strength: 3, agility: 1.5, health_point: 0.8, luck: 0.4 } },
    air: { nom: 'Physique, Air', stat: 'agility', poids: { agility: 3, strength: 1.5, health_point: 0.6, luck: 0.4 } },
    tank: { nom: 'Tank', stat: 'health_point', poids: { health_point: 2.5, physical_defense: 2, magic_defense: 2, strength: 0.5 } },
    soutien: { nom: 'Soutien', stat: 'wisdom', poids: { wisdom: 3, intelligence: 1.2, health_point: 1, luck: 0.6 } },
  };
  const poidsDe = (p, s) => PROFILS[p].poids[s] ?? 0.3;
  // Une stat offensive compte moins si aucune rune à portée de main n'en fait des dégâts. elements : ceux des runes possédées ou fabricables.
  function profilAuto(s, elements = null) {
    const k = (e) => (!elements || elements.has(e) ? 1 : 0.75);
    const n = { feu: s.intelligence * k('intelligence'), terre: s.strength * k('strength'), air: s.agility * k('agility'), soutien: s.wisdom * 0.95, tank: (s.physical_defense + s.magic_defense) / 2 };
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  }
  const note = (stats, profil) => Object.entries(stats).reduce((t, [s, v]) => t + v * poidsDe(profil, s), 0);

  /* ---------- Runes ---------- */
  const OFFENSIVES = ['strength', 'intelligence', 'agility', 'luck'];
  const SANS_DEGATS = new Set(['burred', 'carrying_gust', 'earthen_husk', 'ground_bound', 'dew_gift']);
  const degats = (r) => r.effets.filter((e) => OFFENSIVES.includes(e.element) && e.valeur > 0 && !/critical|^status|mark|boost/.test(e.type) && !SANS_DEGATS.has(e.type))[0] || null;
  // Affinité : la stat qui porte la rune, comparée à la meilleure stat offensive du Moka.
  function affinite(rune, stats, profil) {
    const best = Math.max(1, ...OFFENSIVES.map((s) => stats[s])), d = degats(rune), boost = rune.effets.find((e) => e.statut === 'boost');
    if (d) { const part = stats[d.element] / best; return { genre: 'degats', element: d.element, coef: d.valeur, part, force: part >= 0.8 ? 'forte' : part >= 0.5 ? 'moyenne' : 'faible', score: d.valeur * part * (profil === 'soutien' ? 0.7 : 1) }; }
    if (boost) { const part = stats[boost.element] / best; return { genre: 'renfort', element: boost.element, part, force: part >= 0.8 ? 'forte' : part >= 0.5 ? 'moyenne' : 'faible', score: 9 * part }; }
    const util = { soutien: 11, tank: 9 }[profil] || 6;
    return { genre: 'soutien', element: null, part: null, force: profil === 'soutien' || (profil === 'tank' && rune.cible === 'self') ? 'forte' : 'moyenne', score: util };
  }
  // Combien de fois de suite avec les réserves pleines, sans compter la régénération.
  function lancers(rune, d) { const l = [[rune.mana, d.mana], [rune.energie, d.energie]].filter(([c]) => c > 0).map(([c, r]) => Math.floor(r / c)); return l.length ? Math.min(...l) : null; }

  // Runes libres réparties entre les Mokas : une seule de chaque sorte par Moka, 6 emplacements, les meilleures d'abord.
  function repartirRunes(mokas, libres) {
    const reste = new Map(libres.map((r) => [r.id, r.nb])), plan = new Map(mokas.map((m) => [m.id, []])), paires = [];
    for (const m of mokas) for (const r of libres) {
      if (m.runes.some((x) => x.id === r.id) || !peutPorter(r, m.base, m.niv).ok) continue;
      const a = affinite(r, m.stats, m.profil), n = lancers(r, derivees(m.stats, m.niv));
      if (a.force === 'faible' || n === 0 || (a.genre === 'renfort' && a.element !== PROFILS[m.profil].stat)) continue;
      paires.push({ m, r, a });
    }
    paires.sort((x, y) => y.a.score - x.a.score || y.m.niv - x.m.niv || x.m.id.localeCompare(y.m.id));
    for (const { m, r, a } of paires) { const l = plan.get(m.id); if (!(reste.get(r.id) > 0) || m.runes.length + l.length >= 6) continue; reste.set(r.id, reste.get(r.id) - 1); l.push({ rune: r, a }); }
    return plan;
  }

  // Terre et Air partagent l'énergie : un Moka physique peut jouer les deux. Un Soutien ou un Mage n'est pas détourné vers la Force.
  const physique = (p) => p === 'terre' || p === 'air';
  // Runes du sac qu'il ne peut pas encore porter, mais qui le deviennent en dépensant ses points. La moins chère d'abord.
  function aDebloquer(m, libres) {
    return libres.filter((r) => r.nb > 0 && !m.runes.some((x) => x.id === r.id)).map((r) => ({ rune: r, p: peutPorter(r, m.base, m.niv) })).filter(({ p }) => !p.ok && !p.niveau && p.points > 0 && p.points <= m.points).map((x) => {
      const plus = Object.fromEntries(x.p.manques.map(([s, a, n]) => [s === 'health' ? 'health_point' : s, n - a])), stats = somme(m.stats, plus);
      return { ...x, plus, a: affinite(x.rune, stats, m.profil) };
    }).filter(({ a }) => a.force === 'forte' && (a.genre === 'soutien' || a.element === PROFILS[m.profil].stat || (a.genre === 'degats' && physique(m.profil) && ['strength', 'agility'].includes(a.element)))).sort((x, y) => x.p.points - y.p.points || y.a.score - x.a.score);
  }

  /* ---------- Équipement ---------- */
  const PLACES = ['helmet', 'chest', 'belt', 'boot', 'amulet', 'ring', 'ring'];
  // Objets du sac répartis entre les Mokas, sans jamais donner deux fois le même : le plus gros gain d'abord.
  // Rend, par Moka, les 7 places : { type, porte, mieux, gain }.
  function repartirEquipement(mokas, sac) {
    const places = new Map(mokas.map((m) => { const reste = [...m.equipement]; return [m.id, PLACES.map((type) => { const i = reste.findIndex((o) => o.type === type); return { type, porte: i < 0 ? null : reste.splice(i, 1)[0], mieux: null, gain: 0 }; })]; }));
    const libres = new Set(sac.filter((o) => !o.moka));
    for (;;) {
      let top = null;
      for (const m of mokas) for (const o of libres) {
        if (o.niveau > m.niv) continue;
        for (const p of places.get(m.id)) {
          if (p.type !== o.type || p.mieux) continue;
          const g = note(o.stats, m.profil) - (p.porte ? note(p.porte.stats, m.profil) : 0);
          if (g > 0.5 && (!top || g > top.g + 1e-9 || (Math.abs(g - top.g) < 1e-9 && m.niv > top.m.niv))) top = { m, o, p, g };
        }
      }
      if (!top) return places;
      top.p.mieux = top.o; top.p.gain = top.g; libres.delete(top.o);
    }
  }
  // Meilleur objet à fabriquer pour une place, jugé sur la moyenne de ses stats.
  const moyenne = (plages) => Object.fromEntries(plages.map(([s, a, b]) => [s, (a + b) / 2]));
  function aFabriquer(type, m, recettes, actuel) {
    const l = recettes.filter((r) => r.genre === 'equipement' && r.type === type && !(r.niveau > m.niv) && r.nb > 0).map((r) => ({ r, g: note(moyenne(r.stats), m.profil) - (actuel ? note(actuel.stats, m.profil) : 0) })).sort((a, b) => b.g - a.g);
    return l[0]?.g > 0.5 ? l[0] : null;
  }

  // Meilleur objet du jeu pour une place, à son niveau, même sans l'avoir ni savoir le fabriquer. ref : ce qu'il aurait déjà (stats).
  function aViser(type, m, fiches, ref) {
    const base = ref ? note(ref, m.profil) : 0;
    const l = fiches.filter((f) => f.type === type && !(f.niveau > m.niv)).map((f) => ({ f, g: note(moyenne(f.stats), m.profil) - base })).sort((a, b) => b.g - a.g);
    return l[0]?.g > 0.5 ? l[0] : null;
  }

  const api = { STATS, PROFILS, PLACES, prix, cout, tableauPrix, gain, somme, derivees, pourPrerequis, peutPorter, profilAuto, note, affinite, lancers, degats, repartirRunes, aDebloquer, repartirEquipement, aFabriquer, aViser, moyenne };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.OptiCalcul = api;
})();
