'use strict';
// Lit la map actuelle avec la session du joueur. Uniquement des GET : rien n'est modifié en jeu.
// Le GPS et le relevé lisent les mêmes adresses à l'arrivée sur une map : une seule requête sert aux deux.
const enCours = new Map();
// Coordonnées affichées par le jeu en haut à gauche ; absentes pendant un combat ou un chargement.
const coordAffichee = () => document.querySelector('.world-location-watermark__coordinates')?.textContent.trim() || '';
function lireJeu(url) {
  const map = coordAffichee(), deja = enCours.get(url);
  if (deja && deja.map === map && Date.now() - deja.le < 700) return deja.reponse;
  const reponse = demanderJeu(url);
  enCours.set(url, { le: Date.now(), map, reponse });
  return reponse;
}
async function demanderJeu(url) {
  let r;
  try { r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); } catch { throw new Error('Le jeu ne répond pas. Réessaie.'); }
  if (r.status === 401) throw new Error('Session expirée. Reconnecte-toi au jeu.');
  return { ok: r.ok, status: r.status, corps: await r.json().catch(() => null) };
}
const coordDe = (cell) => `${Math.round(cell.mapCoordinates?.x)}, ${Math.round(cell.mapCoordinates?.y)}`;

// Case actuelle et ses sorties, ou null pendant un combat.
globalThis.lirePosition = async function lirePosition({ frais = false } = {}) {
  if (frais) enCours.delete('/api/world-exploration');
  const { location, encounters } = (await lireJeu('/api/world-exploration')).corps || {};
  const cell = location?.cell;
  if (!cell?.id) return null;
  return {
    moka: location.position, but: location.target, arrivee: Date.parse(location.movementArrivesAt) || 0,
    monstres: (encounters || []).map((e) => e.position).filter(Boolean),
    id: cell.id, coord: coordDe(cell), sorties: (cell.exits || []).map((s) => ({ id: s.cellId, ancre: s.anchorCode, x: s.point?.x, y: s.point?.y })),
  };
};
// Zaaps utilisables pour voyager, et celui de la case actuelle s'il reste à éveiller.
globalThis.lireZaaps = async function lireZaaps({ frais = false } = {}) {
  if (frais) enCours.delete('/api/world-exploration/echoes');
  const { known, local } = (await lireJeu('/api/world-exploration/echoes')).corps || {};
  const connus = Array.isArray(known) ? known : [];
  return {
    zaaps: connus.filter((z) => !z.contested)
      .map((z) => ({ id: z.cellId, code: z.code, coord: `${Math.round(z.coordinates?.x)}, ${Math.round(z.coordinates?.y)}` })),
    ici: local?.cellId ? { id: local.cellId, x: local.point?.x, y: local.point?.y } : null,
    aEveiller: local?.cellId && !connus.some((z) => z.cellId === local.cellId) ? local.cellId : null,
  };
};

// Monstres d'une map, regroupés par espèce. Les variantes rares sont signalées dans la composition :
// « blackSheep: n » = le n-ième mouton est noir. Tout autre champ inconnu est traité comme une variante à découvrir.
const CHAMPS_CONNUS = new Set(['monsterId', 'count', 'version', 'templateId', 'levels', 'blackSheep']);
// Monstres classiques du jeu au 22/12/2026. Tout autre identifiant est signalé comme inconnu (rare, ou nouveauté).
const MONSTRES_CONNUS = new Set([
  'pasture_shepherd', 'cursed_sheep', 'pasture_warden', 'mossback_badger', 'reedskip_hare', 'dewbell_sprite',
  'longshadow', 'gloomroller', 'thornviper', 'bourrameau', 'miragoutte', 'cactrogne',
  'gobe_rosee', 'dallemache', 'rafalbec', 'pendemousse', 'hulocreux', 'cernuit',
  'machepomme', 'filogivre', 'avalombre',
]);
// Ravaudeurs de la Faille : signalés aussi, sous leur nom français.
const RAVAUDEURS = { faufil: 'Compas', cisaille: 'Sécateur', porteur: 'Armillaire', reprise: 'Éventail', pointeveille: 'Fil à plomb' };
// Failles d'une map : une rencontre qui en fait partie porte un champ « rift ». Lues à part des monstres, car la porte peut être vide,
// le groupe déjà battu, ou les captifs des monstres ordinaires. « vers » : la map où mène le fil doré.
function lireFailles(groupes) {
  const nombre = (n) => (Number.isFinite(n) && n > 0 ? n : null), texte = (s) => (typeof s === 'string' && s ? s : null);
  return (groupes || []).filter((g) => g?.rift && typeof g.rift === 'object').map(({ rift: r, state }) => ({
    role: texte(r.kind), vers: texte(r.next), rompu: r.broken === true, captif: r.captive === true, minerai: nombre(r.ore), fin: nombre(r.deadline), etat: texte(state),
  })).filter((f) => f.role || f.vers || f.captif || f.minerai || f.fin).slice(0, 10); // les groupes ordinaires portent un « rift » vide, ou « broken » seul quand la faille est finie
}
// Groupes déjà battus à chaque emplacement de la map : [[emplacement, nombre]]. Le jeu numérote les groupes (« generation ») : le 3e en place veut dire deux battus.
// Un groupe battu garde son numéro jusqu'au suivant : il compte déjà. Ni le Berger, qui se déplace, ni les groupes d'une faille. null : rien de lisible.
function lireBattus(groupes) {
  const l = (groupes || []).filter((g) => g && g.interaction !== 'shepherd' && !g.rift?.kind && Number.isSafeInteger(g.slotIndex) && Number.isSafeInteger(g.generation) && g.generation > 0)
    .map((g) => [g.slotIndex, g.generation - 1 + (g.state === 'respawning' ? 1 : 0)]);
  return l.length ? l : null;
}
function lireMonstres(groupes) {
  const especes = new Map();
  const noter = (id, niveaux, rare) => {
    const e = especes.get(id) || { id, nb: 0, min: null, max: null, ...(rare ? { rare } : {}) };
    for (const n of niveaux) {
      e.nb++;
      if (Number.isInteger(n)) { e.min = Math.min(e.min ?? n, n); e.max = Math.max(e.max ?? n, n); }
    }
    especes.set(id, e);
  };
  for (const g of groupes || []) {
    // Groupe battu : le jeu le garde dans sa réponse jusqu'au suivant, qui a une nouvelle composition.
    if (g.state === 'respawning') continue;
    for (const m of g.composition?.monsters || []) {
      if (typeof m?.monsterId !== 'string') continue;
      const niveaux = Array.from({ length: m.count || 1 }, (_, i) => m.levels?.[i] ?? null);
      const noir = Number.isInteger(m.blackSheep) && m.blackSheep >= 1 && m.blackSheep <= niveaux.length ? m.blackSheep - 1 : -1;
      if (noir >= 0) noter('black_sheep', niveaux.splice(noir, 1), 'Mouton noir');
      const variante = Object.keys(m).find((k) => !CHAMPS_CONNUS.has(k) && m[k]);
      if (niveaux.length) noter(variante ? `${m.monsterId}:${variante}` : m.monsterId, niveaux, 
        variante ? `Variante inconnue (${variante})` : RAVAUDEURS[m.monsterId] || !MONSTRES_CONNUS.has(m.monsterId) && `Monstre inconnu (${m.monsterId})`);
    }
  }
  return [...especes.values()];
}

// Caravanes du joueur (achats et ventes). Le trajet et ses horaires suffisent à la carte pour les suivre sans relire le jeu.
globalThis.lireCaravanes = async function lireCaravanes() {
  const r = await lireJeu('/api/caravans/me?activeOnly=true');
  if (!r.ok || !Array.isArray(r.corps?.caravans)) return null;
  return r.corps.caravans.filter((c) => Array.isArray(c.route) && c.route.length).map((c) => ({
    id: c.caravanId, achat: c.perspective === 'buyer', avec: (c.perspective === 'buyer' ? c.seller : c.buyer)?.username || '',
    objet: c.asset?.definitionCode || '', nb: c.asset?.quantity || 1, etat: c.state,
    route: c.route.map((e) => e.location?.cellId), durees: c.route.map((e) => e.travelDurationSeconds || 0),
    index: c.routeIndex || 0, depuis: c.segmentStartedAt, arrivee: c.estimatedArrivalAt || null, pause: c.pausedAt || null,
  }));
};

globalThis.collecterMap = async function collecterMap() {
  const [monde, sites, portails, zaaps] = await Promise.all([
    lireJeu('/api/world-exploration'), lireJeu('/api/world/resource-sites'),
    lireJeu('/api/world-portals'), lireJeu('/api/world-exploration/echoes'),
  ]);
  if (monde.corps?.resumeBattle) throw new Error('Termine ton combat avant de charger la map.');
  const cell = monde.corps?.location?.cell;
  // Sans la liste complète des ressources, la carte croirait que les autres ont disparu.
  if (!cell?.id || !sites.ok || !Array.isArray(sites.corps?.sites)) throw new Error('Lecture de la map impossible. Réessaie.');
  if (sites.corps.cellId !== cell.id) throw new Error('Tu as changé de map pendant la lecture. Réessaie.');

  // Le Berger est rangé avec les groupes de monstres.
  const berger = (monde.corps.encounters || []).find((e) => e.interaction === 'shepherd');
  const manques = [];
  let donjons = null;
  if (portails.ok && portails.corps?.cellId === cell.id && Array.isArray(portails.corps.portals)) {
    donjons = portails.corps.portals.filter((p) => (p.kind || 'dungeon') === 'dungeon' && p.dungeonId)
      .map((p) => ({ id: p.id, donjon: p.dungeonId, ouvre: p.opensAt, expire: p.expiresAt }));
  } else manques.push('donjons');
  // 404 : pas de zaap sur cette map.
  let echos = null;
  if (zaaps.ok && Array.isArray(zaaps.corps?.known)) {
    const local = zaaps.corps.local;
    echos = {
      known: zaaps.corps.known.map((z) => ({ cellId: z.cellId, code: z.code })),
      local: local?.cellId === cell.id ? { cellId: local.cellId } : null,
    };
  } else if (zaaps.status !== 404) manques.push('zaaps');

  return {
    manques,
    coord: coordDe(cell),
    sites: sites.corps.sites, // bruts, pour les prérequis
    releve: {
      cellId: cell.id,
      serverTime: sites.corps.serverTime || new Date().toISOString(),
      sites: sites.corps.sites.map((s) => ({
        siteId: s.siteId, resourceType: s.resourceType, physicalRemaining: s.physicalRemaining,
        nameKey: s.nameKey, category: s.category,
      })),
      zaaps: echos,
      portails: donjons,
      village: cell.hasSettlement === true,
      berger: berger ? { etat: berger.state } : null,
      monstres: lireMonstres(monde.corps.encounters),
      failles: lireFailles(monde.corps.encounters),
      groupes: lireBattus(monde.corps.encounters),
    },
  };
};
