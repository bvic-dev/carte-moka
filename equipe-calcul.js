'use strict';
// Transforme les données lues par l'extension en états affichables. Fonctions pures : ni page, ni requête, ni horloge cachée.
// Les heures sont toutes en millisecondes à l'heure du serveur.
(() => {
  const PARTIES = ['mokas', 'missions', 'cultures', 'base', 'cuisine'];
  const STATS = ['HealthPoint', 'Strength', 'Intelligence', 'Agility', 'Luck', 'Wisdom', 'PhysicalDefense', 'MagicDefense'];
  const METIERS = ['mining', 'logging', 'farmer', 'cooking'];
  const PALIERS = [0, 120, 340, 700, 1250].map((totalXp, i) => ({ level: i + 1, totalXp })); // observés en jeu ; au-delà, inconnus
  const FAIM_SIGNALEE = 90, FAIM_BLOQUANTE = 100, RECENT = 30 * 6e4;

  /* ---------- Lecture prudente ---------- */
  const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const liste = (v) => (Array.isArray(v) ? v.filter(objet) : []);
  const borner = (x) => Math.min(1, Math.max(0, x));
  // Nombre, texte numérique, ou fraction « a/b » comme dans les cultures. Sinon null.
  function nombre(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string' || !v.trim()) return null;
    const [a, b = '1'] = v.split('/'), n = Number(a) / Number(b);
    return Number.isFinite(n) ? n : null;
  }
  // Le jeu envoie ses textes tels quels, ou en { String, Valid }.
  function texte(v) {
    if (typeof v === 'string') return v.trim();
    return objet(v) && v.Valid !== false && typeof v.String === 'string' ? v.String.trim() : '';
  }
  const cle = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
  // Une date sans fuseau vient du serveur : elle est en UTC.
  function lireDate(v) {
    if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? (v < 1e12 ? v * 1000 : v) : null;
    if (typeof v !== 'string' || !v) return null;
    const t = Date.parse(/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(v) ? v : `${v.replace(' ', 'T')}Z`);
    return Number.isFinite(t) ? t : null;
  }

  // Vérifie la forme de ce qui arrive, et rend toujours la même structure. null : rien d'utilisable.
  function nettoyer(brut) {
    const b = objet(brut);
    if (!b || !Number.isFinite(b.le) || b.le <= 0) return null;
    const instants = {}, lus = {};
    for (const p of PARTIES) {
      if (nombre(objet(b.lus)?.[p]) > 0) lus[p] = b.lus[p];
      if (nombre(objet(b.instants)?.[p]) > 0) instants[p] = b.instants[p];
    }
    const connue = (p, v) => (lus[p] && instants[p] ? v : null);
    const c = objet(b.cultures), o = objet(b.base), k = objet(b.cuisine);
    return {
      le: b.le, decalage: nombre(b.decalage) ?? 0, instants, lus,
      erreur: ['session', 'muet'].includes(b.erreur) ? b.erreur : null,
      manques: liste(b.manques).filter((m) => PARTIES.includes(m.partie)).map((m) => ({ partie: m.partie, le: nombre(m.le) })),
      paliers: objet(b.paliers) || {},
      mokas: connue('mokas', Array.isArray(b.mokas) ? liste(b.mokas).filter((m) => cle(m.ID)) : null),
      missions: connue('missions', Array.isArray(b.missions) ? liste(b.missions) : null),
      cultures: connue('cultures', c && { workers: liste(c.workers), sites: liste(c.sites), nextUnits: objet(c.nextUnits) || {}, staffCapacity: objet(c.staffCapacity) || {} }),
      base: connue('base', o && { workers: liste(o.workers), processingOrders: liste(o.processingOrders), extractionJobs: liste(o.extractionJobs), workshops: liste(o.workshops), buildings: liste(o.buildings), professions: liste(o.professions) }),
      cuisine: connue('cuisine', k && { jobs: liste(k.jobs), professions: liste(k.professions) }),
    };
  }

  /* ---------- Métiers ---------- */
  const rangs = (l) => liste(l).filter((p) => Number.isInteger(p.level) && nombre(p.totalXp) != null).sort((a, b) => a.level - b.level);
  const paliersDe = (eq, metier) => { const l = rangs(objet(eq?.paliers)?.[metier]); return l.length ? l : metier === 'cooking' ? [] : PALIERS; }; // la cuisine a sa propre échelle
  // { niv, xp, but, p } ; p = null quand le palier suivant est inconnu.
  function avance({ level, xp, totalXp, xpToNextLevel }, paliers = PALIERS) {
    const total = nombre(totalXp), suite = nombre(xpToNextLevel), dans = nombre(xp);
    let niv = nombre(level) ?? 0;
    if (total != null) for (const q of paliers) if (niv > 0 && q.level > niv && total >= q.totalXp) niv = q.level;
    const a = paliers.find((q) => q.level === niv), b = paliers.find((q) => q.level === niv + 1);
    // Le reste annoncé par le jeu passe avant les paliers connus.
    if (suite > 0 && dans != null && niv === (nombre(level) ?? 0)) return { niv, xp: dans, but: dans + suite, p: borner(dans / (dans + suite)) };
    if (total != null && a && b && b.totalXp > a.totalXp) return { niv, xp: total, but: b.totalXp, p: borner((total - a.totalXp) / (b.totalXp - a.totalXp)) };
    return { niv, xp: total ?? dans, but: null, p: null };
  }
  function metiersDe(eq, id) {
    const m = {};
    const noter = (code, p) => {
      if (!code) return;
      const v = avance(p, paliersDe(eq, code));
      if (!m[code] || v.niv > m[code].niv || (v.niv === m[code].niv && (v.xp ?? 0) > (m[code].xp ?? 0))) m[code] = v;
    };
    for (const p of eq.base?.professions || []) if (cle(p.mokaId) === id) noter(cle(p.professionCode), p);
    // La cuisine précise ce qu'il manque avant le niveau suivant : elle passe avant la liste générale.
    for (const p of eq.cuisine?.professions || []) if (cle(p.mokaId) === id) { delete m.cooking; noter('cooking', p); }
    for (const w of eq.cultures?.workers || []) if (cle(w.mokaId) === id && m[cle(w.profession)]) noter(cle(w.profession), { level: m[w.profession].niv, totalXp: w.totalXp });
    return m;
  }

  // XP cumulée par métier, la plus récente connue.
  function totauxDe(eq, id) {
    const l = {};
    for (const [p, code] of [...(eq.base?.professions || []).map((v) => [v, cle(v.professionCode)]), ...(eq.cultures?.workers || []).map((v) => [v, cle(v.profession)])]) {
      const n = nombre(p.totalXp);
      if (cle(p.mokaId) === id && code && n != null) l[code] = Math.max(l[code] ?? 0, n);
    }
    return l;
  }

  /* ---------- Rôle : formule du jeu, équipement ignoré ---------- */
  function roleDe(s) {
    if (STATS.some((k) => k !== 'HealthPoint' && s[k] == null)) return ['Rôle inconnu', 'Le jeu n’a pas donné toutes ses stats.'];
    const M = Math.max(1, ...STATS.slice(1).map((k) => s[k]));
    const [[r1, s1, d1], [r2, s2, d2]] = [
      ['Attaquant', (s.Strength + s.Agility) / (2 * M), `Force ${s.Strength} et Agilité ${s.Agility}`],
      ['Mage', s.Intelligence / M, `Intelligence ${s.Intelligence}`],
      ['Tank', s.PhysicalDefense / M, `Défense physique ${s.PhysicalDefense}`],
      ['Résistant', s.MagicDefense / M, `Défense magique ${s.MagicDefense}`],
      ['Soutien', (s.Wisdom + s.Luck) / (2 * M), `Sagesse ${s.Wisdom} et Chance ${s.Luck}`],
    ].sort((a, b) => b[1] - a[1]);
    if (s1 > 0.5 && s1 > 1.2 * s2) return [r1, `${d1} : ce rôle se détache nettement.`];
    if (s1 > 0.4 && s2 > 0.4) return [`${r1}/${r2}`, `Deux rôles proches : ${d1}, puis ${d2}.`];
    return ['Équilibré', 'Aucun rôle ne se détache.'];
  }

  /* ---------- Équipe : tout ce qui ne dépend pas de l'heure ---------- */
  // cases : fonction siteCellId → { c: [x, y], b: biome } ou rien.
  function preparer(eq, cases = () => null) {
    const perimee = new Set(eq.manques.map((m) => m.partie));
    const flagsFrais = !!eq.mokas && !perimee.has('mokas');
    const mokas = (eq.mokas || []).map((b) => {
      const id = cle(b.ID), stats = Object.fromEntries(STATS.map((k) => [k, nombre(b[k])])), soins = objet(b.care) || {};
      return {
        id, nom: texte(b.DisplayName) || texte(b.Name) || 'Moka sans nom', niv: nombre(b.Level), cat: texte(b.Tier), stats,
        pts: nombre(b.AvailableStatPoints) ?? 0, faim: nombre(soins.hunger), bloque: soins.activityBlocked === true || nombre(soins.hunger) >= FAIM_BLOQUANTE,
        portrait: texte(b.Sprite), metiers: metiersDe(eq, id), totaux: totauxDe(eq, id), role: roleDe(stats),
        combat: b.IsInOngoingBattle === true, dispo: b.IsAvailable === true,
        surCarte: b.IsInWorldResourceMission === true, auPoste: b.IsInActiveIdleAssignment === true,
        horsCarte: b.IsInWorldResourceMission === false, sansPoste: b.IsInActiveIdleAssignment === false,
      };
    });
    const activites = new Map(mokas.map((m) => {
      const a = activite(eq, m, { perimee, flagsFrais, cases });
      return [m.id, { ...a, xpFin: xpPrevue(eq, m, a) }];
    }));
    return { mokas, activites, postes: postesDe(eq), perimee, manque: (p) => !eq[p], mokasConnus: !!eq.mokas };
  }

  // XP de métier attendue : une par minute de travail, trajets exclus, quelle que soit la ressource (constaté en jeu).
  // { gain, niv } ; niv seulement si cette session fait passer un niveau dont le palier est connu.
  function xpPrevue(eq, m, a) {
    if (a.genre === 'cuisine') {
      const v = m.metiers.cooking;
      return a.xp > 0 ? { gain: a.xp, niv: v?.but && v.xp + a.xp >= v.but ? v.niv + 1 : null } : null;
    }
    let min = null;
    // Récolté soi-même : l'XP arrive au fil du travail, comme à la base. Seul le temps restant s'ajoute.
    if (a.genre === 'carte' && a.perso) min = a.finTravail != null ? (a.finTravail - Math.max(a.lu, a.debut ?? a.lu)) / 6e4 : null;
    else if (a.genre === 'carte') min = a.debut != null && a.finTravail != null ? (a.finTravail - a.debut) / 6e4 : a.travail != null ? a.travail / 6e4 : null;
    // À la base, l'XP lue compte déjà le travail fait : seul le temps restant s'ajoute.
    if (a.genre === 'base' && a.cible && ['mining', 'logging', 'farmer'].includes(a.metier) && a.fin != null) min = (a.fin - a.lu) / 6e4;
    if (min == null || min < 0) return null;
    const gain = Math.floor(min + 1e-6), total = m.totaux[a.metier], v = m.metiers[a.metier];
    const niv = total != null && v ? Math.max(0, ...paliersDe(eq, a.metier).filter((q) => q.totalXp <= total + gain).map((q) => q.level)) : 0;
    return { gain, niv: v && niv > v.niv ? niv : null };
  }

  // Ce que fait un Moka d'après les lectures. Une lecture ancienne ne contredit jamais un état plus frais du Moka.
  function activite(eq, m, { perimee, flagsFrais, cases }) {
    if (m.combat) return { genre: 'combat' };
    const dementie = (p, faux) => perimee.has(p) && flagsFrais && (faux || m.dispo);
    const rentree = derniereRentree(eq, m.id);
    if (eq.missions && !dementie('missions', m.horsCarte)) {
      const x = eq.missions.find((v) => cle(v.mokaId) === m.id && ['outbound', 'waiting', 'gathering', 'returning'].includes(v.phase));
      if (x) return mission(x, eq.instants.missions, cases);
      const inconnue = eq.missions.find((v) => cle(v.mokaId) === m.id && v.phase !== 'completed');
      if (inconnue && !m.dispo) return { genre: 'occupe', ou: 'carte' };
    }
    if (eq.cultures && !dementie('cultures', m.sansPoste)) {
      const w = eq.cultures.workers.find((v) => cle(v.mokaId) === m.id);
      if (w) return poste(eq, w, m);
    }
    if (eq.base && !dementie('base', false)) { const a = atelier(eq, m); if (a) return a; }
    if (eq.cuisine && !dementie('cuisine', false)) {
      // Un plat prêt n'occupe plus son cuisinier : seules les tâches actives comptent, comme dans le jeu.
      const j = eq.cuisine.jobs.find((v) => cle(v.assignedMokaId) === m.id && v.status === 'active' && v.canClaim !== true);
      if (j) {
        const reste = nombre(j.timeRemainingSec), debut = lireDate(j.startedAt), fin = lireDate(j.endsAt) ?? (reste != null ? eq.instants.cuisine + reste * 1000 : null);
        const duree = debut && fin > debut ? fin - debut : null;
        return { genre: 'cuisine', xp: nombre(j.plannedCookingXp), recette: cle(j.recipeCode), debut, fin, duree, nb: nombreDePlats(j, duree) };
      }
    }
    if (m.bloque && !m.surCarte && !m.auPoste) return { genre: 'faim' };
    if (m.dispo) return { genre: 'libre', rentree };
    return { genre: 'occupe', ou: m.surCarte ? 'carte' : m.auPoste ? 'base' : null };
  }
  function derniereRentree(eq, id) {
    const l = (eq.missions || []).filter((v) => cle(v.mokaId) === id && v.phase === 'completed' && lireDate(v.returnArrivesAt))
      .sort((a, b) => lireDate(b.returnArrivesAt) - lireDate(a.returnArrivesAt));
    return l[0] ? { le: lireDate(l[0].returnArrivesAt), res: cle(l[0].resourceType), nb: nombre(l[0].deliveredUnits), prevu: nombre(l[0].normalSessionUnits), raison: cle(l[0].returnReason) } : null;
  }

  function mission(x, lu, cases) {
    const id = cle(x.siteCellId), k = id ? cases(id) : null;
    const depart = lireDate(x.dispatchedAt), arrivee = lireDate(x.arrivalAt), taux = nombre(x.ratePerHour), prevu = nombre(x.normalSessionUnits);
    const garanties = nombre(x.guaranteedUnits), acquis = nombre(x.earnedUnits) ?? 0;
    let total = prevu > 0 ? prevu : null;
    if ((x.phase === 'waiting' || x.phase === 'gathering') && garanties > 0) total = total ? Math.min(total, garanties) : garanties;
    if (x.phase === 'returning') total = acquis;
    const debut = lireDate(x.workStartedAt) ?? (x.phase === 'waiting' ? lireDate(x.expectedWorkStartsAt) : x.phase === 'outbound' ? arrivee : null);
    const travail = total > 0 && taux > 0 ? (total / taux) * 36e5 : null;
    // En récolte, un départ inconnu se retrouve par ce qu'il reste à récolter depuis la lecture.
    const finTravail = lireDate(x.workEndsAt) ?? (debut != null && travail != null ? debut + travail
      : x.phase === 'gathering' && travail != null ? lu + (Math.max(0, total - acquis) / taux) * 36e5 : null);
    const trajet = x.personal === true ? 0 : depart != null && arrivee >= depart ? arrivee - depart : null;
    const retourLu = lireDate(x.returnArrivesAt);
    return {
      genre: 'carte', phase: x.phase, res: cle(x.resourceType), metier: cle(x.professionCode), lu, taux, total, acquis, prevu, raison: cle(x.returnReason),
      lieu: k && Array.isArray(k.c) ? { x: k.c[0], y: k.c[1], biome: k.b } : null,
      depart, arrivee, debut, finTravail, finTravailSure: lireDate(x.workEndsAt) != null,
      retour: retourLu ?? (finTravail != null && trajet != null ? finTravail + trajet : null), retourSur: retourLu != null,
      travail, perso: x.personal === true, rang: nombre(x.queuePosition),
      site: id, route: Array.isArray(x.route) ? x.route.map(cle).filter(Boolean) : [],
    };
  }

  const auPalier = (l, xp) => rangs(l).filter((r) => r.totalXp <= (xp ?? 0)).at(-1) || rangs(l)[0];
  function tauxDe(w, res) { const n = nombre(auPalier(objet(w.rates)?.[res], nombre(w.totalXp))?.rateNanos); return n > 0 ? n / 1e9 : null; }
  function poste(eq, w, m) {
    const lu = eq.instants.cultures, reste = nombre(w.remainingMs), periode = nombre(w.periodMs), cible = cle(w.targetId);
    const a = { genre: 'base', bat: cle(w.building), metier: cle(w.profession), duty: cle(w.duty), lu, reste, faim: m.bloque };
    if (!cible) {
      // Un site prêt que personne ne récolte : le jeu ne l'y envoie pas tout seul, il faut le lui dire.
      const pris = new Set(eq.cultures.workers.map((v) => cle(v.targetId)));
      const pret = a.duty === 'harvest' && eq.cultures.sites.find((s) => cle(objet(s.config)?.building) === a.bat && s.mature === true && nombre(s.stock) > 0 && !pris.has(cle(s.id)));
      return pret ? { ...a, pret: cle(objet(pret.config).resource), stock: nombre(pret.stock) } : a;
    }
    const site = eq.cultures.sites.find((s) => cle(s.id) === cible), res = cle(objet(site?.config)?.resource);
    const taux = tauxDe(w, res), stock = nombre(site?.stock), fin = reste != null ? lu + Math.max(0, reste) : null;
    // Plusieurs Mokas sur le même gisement le vident ensemble.
    const equipe = eq.cultures.workers.filter((v) => cle(v.targetId) === cible).map((v) => tauxDe(v, res));
    const tauxSite = equipe.every((t) => t) ? equipe.reduce((s, t) => s + t, 0) : null;
    const pas = tauxSite ? 36e5 / tauxSite : null, annonce = nombre(eq.cultures.nextUnits[cible]), production = nombre(site?.production);
    // Prochaine unité : date annoncée par le jeu, sinon d'après l'avancée de l'unité en cours.
    const prochaine = !pas ? null : annonce != null && annonce > lu - pas ? annonce : lu + pas * (1 - borner(production ?? 0));
    const vide = prochaine != null && stock > 0 ? prochaine + (Math.ceil(stock) - 1) * pas : null;
    const tot = vide != null && fin != null && vide < fin;
    return { ...a, cible, res, taux, stock, pas, prochaine, part: taux && tauxSite ? taux / tauxSite : null, fin: tot ? vide : fin, finService: fin, stockAvant: tot, debut: fin != null && periode > 0 ? fin - periode : null };
  }
  const contient = (l, id) => Array.isArray(l) && l.some((v) => cle(objet(v) ? v.mokaId ?? v.id : v) === id);
  const batDe = (w) => cle(w?.nodeCode) || cle(w?.buildingCode);
  // Ce que l'atelier fabrique, toute l'équipe ensemble. Un rendement inconnu donne un produit sans quantité.
  function produitsDe(o, workshops, lu) {
    const ordre = cle(o.orderId), at = workshops.find((v) => ordre && cle(v.sourceId) === ordre);
    const choix = at ? liste(at.choices).filter((c) => Array.isArray(at.selections) && at.selections.includes(c.code)) : [];
    if (!choix.length) return liste(o.outputs).filter((p) => cle(p.resourceType)).map((p) => ({ res: cle(p.resourceType), taux: null }));
    return choix.flatMap((c) => liste(c.outputs).filter((p) => cle(p.resourceType)).map((p) => ({
      res: cle(p.resourceType), lu, avance: borner(nombre(c.progress) ?? 0), par: nombre(p.quantity) ?? 1,
      taux: c.blocked !== true && nombre(c.rate) > 0 && (nombre(p.chance) ?? 1) >= 1 ? nombre(c.rate) : null,
    })));
  }
  function atelier(eq, m) {
    const { workers, processingOrders, extractionJobs, workshops, buildings } = eq.base, lu = eq.instants.base;
    const w = workers.find((v) => cle(v.mokaId) === m.id);
    const fin = (o) => { const f = lireDate(o.endsAt), s = nombre(o.timeRemainingSec); return f ?? (s != null ? lu + Math.max(0, s) * 1000 : null); };
    const duree = (o) => { const s = nombre(o.effectiveDurationSec); return s > 0 ? s * 1000 : null; };
    const b = buildings.find((v) => objet(v.activeUpgrade) && (cle(v.activeUpgrade.builderMokaId) === m.id || (w && cle(w.sourceId) && cle(w.sourceId) === cle(v.activeUpgrade.upgradeId))));
    if (b) return { genre: 'chantier', bat: cle(b.buildingCode), vers: nombre(b.activeUpgrade.toLevel), fin: fin(b.activeUpgrade), duree: duree(b.activeUpgrade) };
    for (const [l, code] of [[processingOrders, 'orderId'], [extractionJobs, 'jobId']]) {
      const o = l.find((v) => (contient(v.assignedMokas, m.id) || (w && cle(w.sourceId) && cle(w.sourceId) === cle(v[code]))) && v.status === 'active' && (lireDate(v.endsAt) != null || nombre(v.timeRemainingSec) > 0));
      if (o) return { genre: 'atelier', bat: cle(o.buildingCode) || batDe(w), produits: produitsDe(o, workshops, lu), equipe: Array.isArray(o.assignedMokas) ? o.assignedMokas.length : 1, manque: o.inputBlocked === true, fin: fin(o), duree: duree(o) };
    }
    return w ? { genre: 'atelier', bat: batDe(w), produits: [], equipe: 1, manque: false, fin: null, duree: null, arret: true } : null;
  }

  function postesDe(eq) {
    const places = eq.cultures?.staffCapacity || {}, qui = new Map();
    const noter = (bat, id) => { if (bat && id) { if (!qui.has(bat)) qui.set(bat, new Set()); qui.get(bat).add(id); } };
    for (const w of eq.cultures?.workers || []) noter(cle(w.building), cle(w.mokaId));
    for (const w of eq.base?.workers || []) if (w.taskType !== 'building_upgrade') noter(batDe(w), cle(w.mokaId));
    for (const o of eq.base?.processingOrders || []) if (o.status === 'active' && Array.isArray(o.assignedMokas)) for (const v of o.assignedMokas) noter(cle(o.buildingCode), cle(objet(v) ? v.mokaId ?? v.id : v));
    const bats = eq.base?.buildings || [], codes = new Set([...bats.map((b) => cle(b.buildingCode)), ...Object.keys(places), ...qui.keys()].filter(Boolean));
    return [...codes].map((code) => {
      const b = bats.find((v) => cle(v.buildingCode) === code) || {};
      return { code, niv: nombre(b.currentLevel), max: nombre(b.maxLevel), places: nombre(places[code]) ?? nombre(b.staffCapacity), qui: [...(qui.get(code) || [])], lu: code in places || qui.has(code) ? !!eq.cultures : !!eq.base };
    }).filter((p) => p.places > 0 || p.qui.length);
  }

  /* ---------- État d'un Moka à l'instant t ---------- */
  // { code, a, fin, sure, p, fait, total, etape: [genre, heure, sure] }
  const part = (t, x, y) => (y > x ? borner((t - x) / (y - x)) : t >= y ? 1 : 0);
  function etat(m, a, t) {
    const e = { code: a.genre, a, fin: null, sure: false, p: null, fait: null, total: null, etape: null, xp: a.xpFin };
    if (a.genre === 'libre') return { ...e, rentree: a.rentree && t - a.rentree.le < RECENT ? a.rentree : null };
    if (a.genre === 'carte') return etatCarte(e, a, t);
    if (a.genre === 'base') return etatBase(e, a, t);
    if (a.genre === 'chantier' || a.genre === 'atelier' || a.genre === 'cuisine') {
      if (a.arret) return { ...e, code: 'attente' };
      if (a.fin == null) return e;
      if (t >= a.fin) return { ...e, code: 'verifier', depuis: a.fin };
      const produits = a.produits?.map((p) => {
        if (!p.taux) return { res: p.res, nb: null, prochaine: null };
        const cycles = (u) => Math.floor(p.avance + (p.taux * Math.max(0, u - p.lu)) / 36e5 + 1e-6), faits = cycles(t), nb = cycles(a.fin) - faits;
        return { res: p.res, nb: nb * p.par, prochaine: nb > 0 ? p.lu + ((faits + 1 - p.avance) / p.taux) * 36e5 : null };
      });
      return { ...e, fin: a.fin, produits, sure: !a.manque, p: a.duree ? borner(1 - (a.fin - t) / a.duree) : null };
    }
    return e;
  }
  function etatCarte(e, a, t) {
    const x = { ...e, fin: a.retour, sure: a.retourSur, total: a.total };
    if (a.retour != null && t >= a.retour) return { ...x, code: 'verifier', fin: null, depuis: a.retour };
    const rang = ['outbound', 'waiting', 'gathering', 'returning'].indexOf(a.phase);
    if (rang === 0 && !(a.arrivee != null && t >= a.arrivee)) return { ...x, code: 'route', p: a.depart != null && a.arrivee != null ? 0.2 * part(t, a.depart, a.arrivee) : 0, fait: 0, etape: a.arrivee != null ? ['arrivee', a.arrivee, true] : null };
    if (rang === 1 && !(a.debut != null && t >= a.debut)) return { ...x, code: 'file', p: 0.2, fait: 0, etape: ['debut', a.debut, false] };
    if (rang < 3 && !(a.finTravail != null && t >= a.finTravail)) {
      // Compte ce que le jeu a annoncé à la lecture, puis ce que le rendement ajoute depuis.
      const base = rang === 2 ? a.lu : a.debut, depuis = a.taux && base != null ? a.acquis + (a.taux * Math.max(0, t - base)) / 36e5 : a.acquis;
      const debut = a.debut ?? a.arrivee, fait = Math.max(a.acquis, Math.floor(depuis));
      return { ...x, code: 'recolte', deduit: rang < 2, p: a.finTravail != null && debut != null ? 0.2 + 0.6 * part(t, debut, a.finTravail) : 0.2, xp: a.perso && a.xpFin && a.finTravail != null ? { ...a.xpFin, gain: Math.floor(Math.max(0, a.finTravail - t) / 6e4 + 1e-6) } : a.xpFin, fait: a.total ? Math.min(a.total, fait) : fait, etape: a.finTravail != null ? ['travail', a.finTravail, a.finTravailSure] : null };
    }
    const debutRetour = a.finTravail ?? a.lu;
    return { ...x, code: 'retour', deduit: rang < 3, p: a.retour != null ? 0.8 + 0.2 * part(t, debutRetour, a.retour) : 0.8, fait: a.total };
  }
  function etatBase(e, a, t) {
    if (!a.cible) {
      if (a.reste === 0 || a.pret) return { ...e, code: 'relancer' };
      return { ...e, code: a.duty === 'care' ? 'soins' : 'attente' };
    }
    if (a.fin == null) return e;
    if (t >= a.fin) return { ...e, code: 'verifier', depuis: a.fin };
    // Unités de ce Moka entre maintenant et sa fin, d'après son rendement.
    let reste = null;
    if (a.pas && a.part) {
      const avant = (u) => (u < a.prochaine ? 0 : 1 + Math.floor((u - a.prochaine) / a.pas + 1e-6));
      const jusqua = (u) => (a.stock != null ? Math.min(Math.max(0, Math.floor(a.stock)), avant(u)) : avant(u));
      reste = Math.floor((jusqua(a.fin) - jusqua(t)) * a.part + 1e-6);
    }
    const xp = a.xpFin && { ...a.xpFin, gain: Math.floor((a.fin - t) / 6e4 + 1e-6) };
    return { ...e, xp, fin: a.fin, sure: !a.stockAvant, reste, p: a.debut != null ? part(t, a.debut, a.finService) : null, etape: a.stockAvant ? ['stock', a.fin, false] : null };
  }

  // Combien de plats dans une cuisson. L'extension le lit depuis la version 1.30.4 ; avant, on le retrouve par la durée d'un plat, si le compte tombe juste.
  const SECONDES_PLAT = { carrot_soup: 20, grilled_leg_of_cursed_lamb: 15, pasture_stew: 35, roasted_carrots: 15 };
  function nombreDePlats(j, duree) {
    const lu = nombre(j.plats);
    if (lu > 0) return Math.floor(lu);
    const n = duree / 1000 / (Object.hasOwn(SECONDES_PLAT, j.recipeCode) ? SECONDES_PLAT[j.recipeCode] : NaN);
    return n >= 1 && Math.abs(n - Math.round(n)) < 0.02 ? Math.round(n) : null;
  }

  // Position, de 0 à 1 sur le trajet, de chaque unité récoltée ou fabriquée pendant cette tâche. Vide si le rendement est inconnu.
  const MAX_REPERES = 40, MAX_UNITES = 2000; // au-delà de 40, les symboles se toucheraient ; 2000 protège d'un rendement absurde
  function unites(a) {
    const l = [];
    if (a.genre === 'carte') {
      const n = Math.floor(a.total || 0);
      if (n <= MAX_UNITES) for (let k = 1; k <= n; k++) l.push(0.2 + (0.6 * k) / n);
    } else if (a.genre === 'base' && a.cible && a.debut != null && a.pas && a.part) {
      // Son propre rythme, calé sur la prochaine unité du gisement.
      const pas = a.pas / a.part, avant = Math.floor((a.prochaine - a.debut) / pas);
      for (let u = a.prochaine - avant * pas; u <= a.fin + 1 && l.length <= MAX_UNITES; u += pas) l.push(part(u, a.debut, a.finService));
    } else if (a.genre === 'atelier' && a.duree && a.fin != null) {
      const debut = a.fin - a.duree;
      for (const p of a.produits) {
        if (!p.taux) continue;
        const cycle = 36e5 / p.taux, zero = p.lu - p.avance * cycle;
        // Une fabrication commencée avec la session n'est pas une unité finie : marge de 2 % pour les arrondis.
        for (let u = zero + (Math.floor((debut - zero) / cycle + 0.02) + 1) * cycle; u <= a.fin && l.length <= MAX_UNITES; u += cycle) l.push(part(u, debut, a.fin));
      }
    } else if (a.genre === 'cuisine') { const n = Math.min(MAX_UNITES, a.nb || 1); for (let k = 1; k <= n; k++) l.push(k / n); // un plat après l'autre
    } else if (a.genre === 'chantier') l.push(1);
    return l.length > MAX_UNITES ? [] : l.sort((x, y) => x - y);
  }
  // Symboles à dessiner : { xs, par }. Trop d'unités : un symbole en vaut plusieurs, à la place de la dernière de son groupe.
  function reperes(a) {
    const l = unites(a), par = Math.max(1, Math.ceil(l.length / MAX_REPERES));
    return { xs: l.filter((_, i) => (i + 1) % par === 0 || i === l.length - 1), par };
  }

  // Ce qui réclame le joueur d'abord, puis les libres, puis les prochains à finir.
  const estLibre = (e) => e.code === 'libre';
  const rang = (e) => ({ relancer: 0, verifier: 1, libre: 2, faim: 3 }[e.code] ?? (e.fin != null ? 4 : 5));
  const comparer = (a, b) => rang(a.e) - rang(b.e) || (a.e.fin ?? 0) - (b.e.fin ?? 0) || a.m.nom.localeCompare(b.m.nom, 'fr');

  // Heures à venir où une relecture apprendra quelque chose. La clé reconnaît la même étape d'une lecture à l'autre.
  function echeances(prep, t) {
    const l = [];
    for (const [id, a] of prep.activites) {
      const noter = (quoi, le) => { if (le > t) l.push({ cle: `${id}:${quoi}`, le }); };
      if (a.genre === 'carte') { noter('arrivee', a.arrivee); if (a.phase === 'waiting') noter('debut', a.debut); noter('travail', a.finTravail); noter('retour', a.retour); }
      else noter(a.genre, a.fin);
    }
    return l.sort((x, y) => x.le - y.le);
  }
  // Prochaine relecture à programmer, sans jamais revenir sur une fin déjà relancée.
  // Marge de 12 s : une fin recalculée bouge un peu, mais deux plats qui se suivent ont au moins 15 s d'écart.
  const prochaineRelance = (l, faites) => l.find((x) => !(Math.abs((faites.get(x.cle) ?? -Infinity) - x.le) < 12000)) || null;

  const api = { PARTIES, STATS, METIERS, PALIERS, FAIM_SIGNALEE, nombre, texte, lireDate, nettoyer, paliersDe, avance, roleDe, preparer, etat, unites, reperes, nombreDePlats, estLibre, rang, comparer, echeances, prochaineRelance };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.EquipeCalcul = api;
})();
