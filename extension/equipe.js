'use strict';
// Écran « Équipe » de la carte : lit ce que font les Mokas, seulement quand cet écran le demande. Uniquement des GET.
(() => {
  const DELAI = 10000, RECENT = 36e5, PAGES = 10, COTE = 96;
  const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const garder = (o, champs) => Object.fromEntries(champs.filter((c) => o[c] !== undefined).map((c) => [c, o[c]]));
  // Une liste absente est une réponse inattendue ; une liste vide peut arriver sous la forme null.
  function liste(corps, champ, facultatif = false) {
    if (!(champ in corps) && !facultatif) throw new Error(`Réponse inattendue : ${champ}`);
    const v = corps[champ] ?? [];
    if (!Array.isArray(v)) throw new Error(`Réponse inattendue : ${champ}`);
    return v.filter(objet);
  }
  async function lire(url) {
    const r = await lireJeu(url);
    if (!r.ok || !r.corps || typeof r.corps !== 'object') throw new Error(`Lecture impossible (${r.status})`);
    return r.corps;
  }
  // « serverTimeUtc » arrive parfois sans fuseau : c'est de l'UTC.
  function heureServeur(corps) {
    const v = corps?.serverTimeUtc ?? corps?.serverTime;
    const t = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(v) ? v : `${v}Z`) : NaN;
    return Number.isFinite(t) && t > 1e12 ? t : null;
  }

  const MOKA = ['ID', 'Name', 'DisplayName', 'Level', 'Tier', 'HealthPoint', 'Strength', 'Intelligence', 'Agility', 'Luck', 'Wisdom', 'PhysicalDefense', 'MagicDefense',
    'AvailableStatPoints', 'Sprite', 'IsInOngoingBattle', 'IsInWorldResourceMission', 'IsInActiveIdleAssignment', 'IsAvailable'];
  const MISSION = ['mokaId', 'siteId', 'siteCellId', 'resourceType', 'professionCode', 'phase', 'returnReason', 'dispatchedAt', 'arrivalAt', 'workStartedAt', 'workEndsAt', 'returnArrivesAt',
    'expectedWorkStartsAt', 'earnedUnits', 'guaranteedUnits', 'normalSessionUnits', 'ratePerHour', 'queuePosition', 'deliveredUnits', 'personal'];
  const ORDRE = ['orderId', 'jobId', 'status', 'buildingCode', 'endsAt', 'timeRemainingSec', 'effectiveDurationSec', 'inputBlocked', 'assignedMokas'];
  const METIER = ['mokaId', 'professionCode', 'level', 'xp', 'totalXp', 'xpToNextLevel'];
  const produits = (o) => liste(o, 'outputs', true).map((p) => garder(p, ['resourceType', 'quantity', 'chance']));

  // Le jeu ne donne pas le chemin, mais ses durées suivent le plus court : environ 2 s par map (9 trajets comparés).
  function chemin(m) {
    if (m.phase === 'completed') return [];
    if (m.personal === true || m.originCellId === m.siteCellId) return [m.siteCellId];
    const etapes = globalThis.trouverTrajet?.(m.originCellId, [m.siteCellId]);
    return etapes ? [m.originCellId, ...etapes.map((e) => e.id)] : [];
  }

  // Chaque lecture rend { donnees, serveur } : les durées restantes comptent à partir de l'heure de leur propre réponse.
  const LECTURES = {
    async mokas() {
      const corps = await lire('/api/mokas/getMokas');
      if (!Array.isArray(corps)) throw new Error('Réponse inattendue : mokas');
      return { donnees: corps.filter(objet).map((m) => ({ ...garder(m, MOKA), care: garder(objet(m.care) || {}, ['hunger', 'activityBlocked']) })) };
    },
    async missions() {
      const donnees = [];
      let serveur = null, suite = '';
      // Une page manquante fait échouer toute la lecture : mieux vaut l'ancienne liste qu'une liste trouée.
      for (let n = 0; n < PAGES; n++) {
        const corps = await lire(`/api/world/resource-missions${suite}`);
        serveur ??= heureServeur(corps);
        const recentes = (serveur ?? Date.now()) - RECENT;
        const page = liste(corps, 'missions'), utiles = page.filter((m) => m.phase !== 'completed' || Date.parse(m.returnArrivesAt) > recentes);
        donnees.push(...utiles.map((m) => ({ ...garder(m, MISSION), route: chemin(m) })));
        // Les plus récentes d'abord : après une journée, la suite n'est que de l'historique.
        if (!corps.nextCursor || Date.parse(page.at(-1)?.dispatchedAt) < recentes - 24 * 36e5) break;
        suite = `?cursor=${encodeURIComponent(corps.nextCursor)}`;
      }
      return { donnees, serveur };
    },
    async cultures() {
      const corps = await lire('/api/idle/cultivation/status');
      return { serveur: heureServeur(corps), donnees: {
        workers: liste(corps, 'workers').map((w) => garder(w, ['mokaId', 'building', 'profession', 'duty', 'remainingMs', 'periodMs', 'totalXp', 'targetId', 'levels', 'rates'])),
        sites: liste(corps, 'sites', true).map((s) => ({ ...garder(s, ['id', 'stock', 'production', 'mature', 'readyAtMs', 'depleted']), config: garder(objet(s.config) || {}, ['resource', 'building']) })),
        types: liste(corps, 'types', true).map((t) => garder(t, ['resource', 'input', 'building', 'preparationMs', 'baseStock', 'careBonus'])), capacity: corps.capacity ?? null,
        nextUnits: objet(corps.nextUnits) || {}, staffCapacity: objet(corps.staffCapacity) || {},
      } };
    },
    async base() {
      const corps = await lire('/api/idle/outpost/status');
      const ordres = (champ) => liste(corps, champ, true).filter((o) => o.status === 'active').map((o) => ({ ...garder(o, ORDRE), outputs: produits(o) }));
      return { serveur: heureServeur(corps), donnees: {
        workers: liste(corps, 'workers', true).map((w) => garder(w, ['mokaId', 'taskType', 'sourceId', 'buildingCode', 'nodeCode'])),
        processingOrders: ordres('processingOrders'), extractionJobs: ordres('extractionJobs'),
        workshops: liste(corps, 'workshops', true).filter((a) => a.sourceId).map((a) => ({ ...garder(a, ['buildingCode', 'sourceId', 'selections']),
          choices: liste(a, 'choices', true).filter((c) => a.selections?.includes?.(c.code)).map((c) => ({ ...garder(c, ['code', 'rate', 'progress', 'blocked']), outputs: produits(c) })) })),
        buildings: liste(corps, 'buildings').map((b) => ({ ...garder(b, ['buildingCode', 'currentLevel', 'maxLevel', 'staffCapacity']),
          activeUpgrade: objet(b.activeUpgrade) && garder(b.activeUpgrade, ['upgradeId', 'builderMokaId', 'timeRemainingSec', 'effectiveDurationSec', 'toLevel']) })),
        professions: liste(corps, 'professions').map((p) => garder(p, METIER)),
      } };
    },
    async cuisine() {
      const corps = await lire('/api/cooking/workshop');
      return { serveur: heureServeur(corps), donnees: {
        jobs: liste(corps, 'jobs').map((j) => ({ ...garder(j, ['assignedMokaId', 'recipeCode', 'status', 'startedAt', 'endsAt', 'timeRemainingSec', 'canClaim', 'plannedCookingXp']), plats: (Array.isArray(j.outputs) ? j.outputs : []).reduce((t, o) => t + (Number(o?.quantity) || 0), 0) || null })),
        professions: liste(corps, 'cookingProfessionProgress', true).map((p) => garder(p, METIER)),
      } };
    },
  };

  globalThis.lireEquipe = async function lireEquipe(avant) {
    const res = await Promise.all(Object.entries(LECTURES).map(async ([partie, lecture]) => {
      const debut = Date.now();
      try {
        const r = await lecture(), fin = Date.now();
        return { partie, ...r, milieu: (debut + fin) / 2, trajet: fin - debut };
      } catch (e) { return { partie, echec: e.message || 'Échec' }; }
    }));
    // La réponse la plus rapide donne l'écart d'horloge le plus juste.
    const [repere] = res.filter((r) => r.serveur).sort((a, b) => a.trajet - b.trajet);
    const decalage = repere ? Math.round(repere.serveur - repere.milieu) : avant?.decalage || 0;
    const equipe = { decalage, instants: {}, lus: {}, paliers: { ...avant?.paliers }, manques: [], erreur: null };
    for (const r of res) {
      const p = r.partie;
      if (!r.echec) {
        equipe[p] = r.donnees;
        equipe.instants[p] = r.serveur ?? Math.round(r.milieu + decalage);
        equipe.lus[p] = Math.round(r.milieu);
        continue;
      }
      const connue = avant?.lus?.[p] ? avant : null;
      equipe[p] = connue?.[p] ?? null;
      if (connue) { equipe.instants[p] = connue.instants[p]; equipe.lus[p] = connue.lus[p]; }
      equipe.manques.push({ partie: p, le: connue?.lus[p] ?? null });
    }
    // Les paliers d'XP ne sont donnés que pour un Moka au travail : garder les plus longs vus par métier.
    for (const w of equipe.cultures?.workers || []) {
      if (w.profession && Array.isArray(w.levels) && w.levels.length > (equipe.paliers[w.profession]?.length || 0)) {
        equipe.paliers[w.profession] = w.levels.filter(objet).map((l) => garder(l, ['level', 'totalXp']));
      }
      delete w.levels;
    }
    if (res.some((r) => r.echec?.startsWith('Session expirée'))) equipe.erreur = 'session';
    else if (res.every((r) => r.echec)) equipe.erreur = 'muet';
    return { le: Date.now(), ...equipe };
  };

  /* ---------- Portraits ---------- */
  // Le jeu exige sa session pour ces images : le site reçoit une copie réduite.
  function adressePortrait(chemin) {
    try {
      const u = new URL(chemin, location.origin);
      return u.origin === location.origin && u.pathname.startsWith('/api/moka-sprites/') ? u.pathname + u.search : null;
    } catch { return null; }
  }
  async function lirePortrait(chemin) {
    const r = await fetch(adressePortrait(chemin), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`Portrait refusé (${r.status})`);
    const image = await createImageBitmap(await r.blob()), k = Math.min(1, COTE / Math.max(image.width, image.height));
    const toile = new OffscreenCanvas(Math.max(1, Math.round(image.width * k)), Math.max(1, Math.round(image.height * k)));
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    image.close?.();
    const petit = await toile.convertToBlob({ type: 'image/webp', quality: 0.85 });
    const octets = new Uint8Array(await petit.arrayBuffer());
    return `data:${petit.type};base64,${btoa(Array.from(octets, (o) => String.fromCharCode(o)).join(''))}`;
  }
  const refuses = new Map(); // portraits en échec : nouvel essai dix minutes plus tard
  async function majPortraits(mokas) {
    const { portraits = {} } = await chrome.storage.local.get('portraits');
    const utiles = new Set(mokas.map((m) => m.Sprite).filter((s) => typeof s === 'string' && adressePortrait(s)));
    const suivants = Object.fromEntries(Object.entries(portraits).filter(([s]) => utiles.has(s)));
    const nouveaux = [...utiles].filter((s) => !suivants[s] && Date.now() - (refuses.get(s) || 0) > 6e5);
    await Promise.all(nouveaux.map(async (s) => {
      try { suivants[s] = await lirePortrait(s); } catch { refuses.set(s, Date.now()); }
    }));
    if (Object.keys(suivants).sort().join() !== Object.keys(portraits).sort().join()) await chrome.storage.local.set({ portraits: suivants });
  }

  /* ---------- Quand lire ---------- */
  // Tous les onglets du jeu reçoivent la demande : un seul lit, et jamais deux fois en dix secondes.
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-equipe', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { equipe: avant } = await chrome.storage.local.get('equipe'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI) return;
      const equipe = await lireEquipe(avant);
      if (!chrome.runtime?.id) return;
      await chrome.storage.local.set({ equipe });
      if (!equipe.manques.some((m) => m.partie === 'mokas')) await majPortraits(equipe.mokas);
    });
  }
  const tenter = () => repondre().catch(() => {}); // extension rechargée ou stockage plein : la page signale l'absence de réponse
  chrome.storage.onChanged.addListener((c) => { if (c.equipeDemande?.newValue) tenter(); });
  // Jeu ouvert juste après une demande restée sans réponse.
  chrome.storage.local.get('equipeDemande').then(({ equipeDemande }) => { if (Date.now() - (equipeDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
