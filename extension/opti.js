'use strict';
// Écran Opti : stats, runes et équipement de chaque Moka. Lu seulement quand la page le demande, au plus une fois par minute. Uniquement des GET.
// Les réponses sur les runes pèsent 0,5 à 1 Mo chacune (images intégrées) : elles sont lues une par une, et seules les données utiles sont gardées.
(() => {
  const DELAI = 60000;
  const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  // Le jeu envoie tantôt une valeur simple, tantôt { String | Int32 | Float64, Valid }.
  const val = (x) => (x && typeof x === 'object' ? (x.Valid ? x.String ?? x.Int32 ?? x.Float64 ?? null : null) : x ?? null);
  const chemin = (s) => (typeof s === 'string' && s.length < 160 && /\.(webp|png|svg)$/.test(s) ? s.replace(/^\/?(assets\/)?/, '') : null);
  // Les runes anciennes ont un identifiant illisible : leur nom anglais donne la clé des textes.
  const cle = (k, nom) => (/^[a-z0-9_]+$/.test(k || '') ? k : String(nom || k || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  function runeJoueur(x) {
    const r = x.Rune || {};
    return { id: cle(val(r.RuneKey), r.Name), nom: r.Name || null, type: r.Type || null, niveau: val(r.RequiredLevel) || 1, mana: val(r.ManaCost) || 0, energie: val(r.EnergyCost) || 0, portee: val(r.Range), cible: val(r.TargetType), image: chemin(r.Sprite),
      effets: liste(x.RuneEffects).map((e) => ({ type: e.EffectType, valeur: val(e.Value), element: val(e.Element) || null, statut: val(e.StatusEffect) || null, duree: val(e.Duration) || null, chance: val(e.Probability) || null })), prerequis: liste(x.RuneRequirements).map((q) => [q.StatName, q.MinimumValue]) };
  }
  const runeAtelier = (r) => ({ id: r.id, nom: r.name || null, type: r.type || null, niveau: r.requiredLevel || 1, mana: r.manaCost || 0, energie: r.energyCost || 0, portee: r.range ?? null, cible: r.targetType || null, image: chemin(r.sprite),
    effets: liste(r.effects).map((e) => ({ type: e.effectType, valeur: e.value ?? null, element: e.element || null, statut: e.statusEffect || null, duree: e.duration || null, chance: e.probability || null })), prerequis: liste(r.requirements).map((q) => [q.statName, q.minimumValue]) });
  async function lire(url) {
    const r = await lireJeu(url);
    if (!r.ok || !r.corps) throw new Error(`Lecture impossible (${r.status})`);
    return r.corps;
  }
  globalThis.lireOpti = async function lireOpti() {
    const [mokas, sac, fiches, atelier] = await Promise.all(['/api/mokas/getMokas', '/api/equipment/inventory', '/api/equipment/definitions', '/api/rune-craft/workshop'].map(lire));
    const niveaux = new Map(liste(fiches).map((d) => [d.id, d])), equipe = [];
    for (const m of liste(mokas)) {
      const { runes } = await lire(`/api/mokas/${encodeURIComponent(m.ID)}/runes`);
      equipe.push({ id: m.ID, nom: val(m.DisplayName) || val(m.Name) || 'Moka', niv: m.Level || 1, points: m.AvailableStatPoints || 0, portrait: m.Sprite || null,
        base: { health_point: m.HealthPoint, strength: m.Strength, intelligence: m.Intelligence, agility: m.Agility, luck: m.Luck, wisdom: m.Wisdom, physical_defense: m.PhysicalDefense, magic_defense: m.MagicDefense }, runes: liste(runes).map((x) => ({ ...runeJoueur(x), place: x.Slot ?? null })) });
    }
    const libres = new Map();
    for (const x of liste(await lire('/api/player-runes/unassigned'))) { const r = runeJoueur(x); if (libres.has(r.id)) libres.get(r.id).nb++; else libres.set(r.id, { ...r, nb: 1 }); }
    const objets = liste(sac).map((o) => { const d = niveaux.get(o.equipmentId); return { uid: o.equipmentItemId, id: o.equipmentId, type: o.equipmentType || d?.type, stats: o.rolledStats || {}, niveau: d?.requirements?.minLevel || 1, image: chemin(d?.sprite), moka: o.equipped ? o.mokaId || null : null }; });
    return { le: Date.now(), erreur: null, equipe, sac: objets, libres: [...libres.values()], atelier: liste(atelier.runes).map(runeAtelier),
      fiches: liste(fiches).map((f) => ({ id: f.id, type: f.type || null, niveau: f.requirements?.minLevel || 1, image: chemin(f.sprite), stats: liste(f.statRanges).map((s) => [s.stat, s.min, s.max]) })) };
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-opti', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { opti: avant } = await chrome.storage.local.get('opti'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI && !avant.erreur) return;
      let o;
      try { o = await lireOpti(); } catch (e) { o = { ...(avant || { equipe: null, sac: [], libres: [], atelier: [] }), le: avant?.le || 0, erreur: /session/i.test(e.message) ? 'session' : 'lecture', essai: Date.now() }; }
      if (chrome.runtime?.id) await chrome.storage.local.set({ opti: o });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.optiDemande?.newValue) tenter(); });
  chrome.storage.local.get('optiDemande').then(({ optiDemande }) => { if (Date.now() - (optiDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
