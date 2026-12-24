'use strict';
// Accueil : ce que le joueur peut faire maintenant, le plus pressé d'abord. Fonctions pures, testées par node.
(() => {
  const pl = (n, x, y = `${x}s`) => `${n} ${n > 1 ? y : x}`, enumerer = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
  // mokas : { id, nom, code, faim, meilleur } ; conseils : { id, nom, objets, points } ; quetes : { pretes: [titre], histoire: [{ qui, titre }] } ;
  // file : { mode, marche, erreur, prevus: [id], bloques: [{ id, nom, raison }] } ; joue : le Moka joué ; doute : lecture trop vieille pour affirmer ; plat : un plat du sac.
  function aFaire({ mokas = [], conseils = [], quetes = {}, file = null, joue = null, doute = false, plat = '', avecFile = true }) {
    const occuper = avecFile ? { bouton: 'Préparer un travail', href: '#file' } : { bouton: 'Voir les gisements', href: 'index.html' };
    const l = [], prevus = new Set(file?.prevus || []), peut = doute ? 'est sans doute' : 'est';
    // En mode « guide-moi », la file n'est jamais « en marche » : ce n'est pas une panne.
    if (file?.mode === 'auto' && !file.marche && prevus.size) l.push({ cle: 'file', titre: 'Ta file de travail est en pause', texte: file.erreur || `${pl(prevus.size, 'travail', 'travaux')} en attente`, bouton: 'Voir la file', href: '#file' });
    for (const m of mokas.filter((x) => x.faim >= 90)) l.push({ cle: `faim:${m.id}`, moka: m.id, titre: `${m.nom} a trop faim`, texte: `${m.faim} sur 100. ${plat ? `Tu as de quoi le nourrir : ${plat}.` : 'Cuisine-lui un plat, puis nourris-le dans le jeu.'}`, bouton: plat ? 'Voir le sac' : 'Voir les plats', href: plat ? '#sac' : '#ateliers' });
    for (const b of file?.bloques || []) l.push({ cle: `bloque:${b.id}`, moka: b.id, titre: `Le travail de ${b.nom} est bloqué`, texte: b.raison || 'La file dit pourquoi.', bouton: 'Voir la file', href: '#file' });
    // Le Moka joué n'est jamais « à occuper », ni ceux que la file va envoyer.
    const seuls = mokas.filter((m) => m.id !== joue && !prevus.has(m.id) && !(m.faim >= 90) && !(file?.bloques || []).some((b) => b.id === m.id)), libres = seuls.filter((m) => m.code === 'libre');
    for (const m of seuls.filter((x) => x.code === 'verifier')) l.push({ cle: `verifier:${m.id}`, moka: m.id, titre: `${m.nom} devrait avoir fini`, texte: 'Le jeu ne l’a pas encore confirmé.', bouton: 'Voir son travail', href: '#metiers' });
    for (const m of seuls.filter((x) => x.code === 'relancer')) l.push({ cle: `relancer:${m.id}`, moka: m.id, titre: `${m.nom} est à relancer`, texte: 'Il est à son poste, mais n’a plus de travail.', bouton: 'Voir la base', href: '#base' });
    if (libres.length > 2) l.push({ cle: 'libres', moka: libres[0].id, choisir: libres[0].id, titre: `${libres.length} Mokas sont ${doute ? 'sans doute ' : ''}libres`, texte: enumerer(libres.map((m) => m.nom)), ...occuper });
    else for (const m of libres) l.push({ cle: `libre:${m.id}`, moka: m.id, choisir: m.id, titre: `${m.nom} ${peut} libre`, texte: m.meilleur || '', ...occuper });
    for (const t of quetes.pretes || []) l.push({ cle: `quete:${t}`, symbole: 'quete', titre: 'Une récompense t’attend', texte: t, bouton: 'Voir la quête', href: '#quetes' });
    for (const q of quetes.histoire || []) l.push({ cle: `histoire:${q.qui}`, symbole: 'quete', titre: `Va parler à ${q.qui}`, texte: q.titre, bouton: 'Voir la quête', href: '#quetes' });
    // Une seule ligne pour toute l'équipe : le détail est dans Conseils.
    const c = conseils.filter((x) => x.objets || x.points).sort((a, b) => b.objets * 12 + b.points - a.objets * 12 - a.points), n = c.reduce((t, x) => t + x.objets, 0), pts = c.reduce((t, x) => t + x.points, 0);
    if (c.length) l.push({ cle: 'conseils', moka: c[0].id, opti: c[0].id, titre: c.length > 1 ? `${c.length} Mokas peuvent progresser` : `${c[0].nom} peut progresser`, texte: `${[n && `${pl(n, 'objet ou rune', 'objets ou runes')} à mettre`, pts && `${pl(pts, 'point')} à dépenser`].filter(Boolean).join(', ')}${c.length > 1 ? `. Commence par ${c[0].nom}` : ''}.`, bouton: 'Voir les conseils', href: '#opti' });
    return l;
  }
  // Places sur la piste, en %, dans l'ordre des retours : écartées au besoin pour que les visages ne se cachent pas. L'heure écrite fait foi.
  function placer(durees, { debut = 13, fin = 95, ecart = 11 } = {}) {
    if (!durees.length) return [];
    const max = Math.max(30 * 6e4, ...durees), l = durees.map((d) => debut + (fin - debut) * Math.max(0, d) / max), pas = Math.min(ecart, (fin - debut) / Math.max(1, l.length - 1));
    for (let i = 1; i < l.length; i++) l[i] = Math.max(l[i], l[i - 1] + pas);
    l[l.length - 1] = Math.min(l.at(-1), fin);
    for (let i = l.length - 2; i >= 0; i--) l[i] = Math.min(l[i], l[i + 1] - pas);
    return l.map((x) => Math.round(x * 10) / 10);
  }
  const titre = (dehors, total) => (!total ? 'Bienvenue' : !dehors ? 'Aucun Moka au travail' : dehors === 1 ? 'Un Moka au travail' : dehors === total ? 'Toute l’équipe est au travail' : `${['', '', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf'][dehors] || dehors} Mokas au travail`);
  const api = { aFaire, placer, titre };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.AccueilCalcul = api;
})();
