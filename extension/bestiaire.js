'use strict';
// Écran Bestiaire : lu seulement quand la page le demande, au plus une fois par minute. Uniquement des GET.
(() => {
  const DELAI = 60000;
  const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const code = (cle) => String(cle || '').split('.').slice(1).join('.');
  // Certaines images arrivent en base64 (plus de 100 Ko chacune) : seuls les chemins sont gardés.
  const chemin = (s) => (typeof s === 'string' && s.length < 160 && /\.(webp|png|svg)$/.test(s) ? s.replace(/^\/?(assets\/)?/, '') : null);
  function fiche(d) {
    if (!d || typeof d !== 'object') return null;
    return { type: d.type || null, niveau: d.requirements?.minLevel ?? d.requiredLevel ?? null, stats: liste(d.statRanges).map((s) => [s.stat, s.min, s.max]), mana: d.manaCost || 0, energie: d.energyCost || 0, prerequis: liste(d.requirements).map((r) => [r.statName, r.minimumValue]) };
  }
  async function lire(url) {
    const r = await lireJeu(url);
    if (!r.ok || !r.corps) throw new Error(r.status === 401 ? 'session' : `Lecture impossible (${r.status})`);
    return r.corps;
  }
  globalThis.lireBestiaire = async function lireBestiaire(avant) {
    const [livre, runes, equipement, cuisine, ressources] = await Promise.allSettled(['/api/camp/bestiary', '/api/rune-craft/workshop', '/api/equipment/recipes', '/api/cooking/workshop', '/api/player-resources'].map(lire));
    if (livre.status !== 'fulfilled' || !Array.isArray(livre.value.pages)) throw livre.reason || new Error('Réponse inattendue : bestiaire');
    const pages = liste(livre.value.pages).map((p) => ({
      rang: p.slot, etat: p.state, id: code(p.monster?.key) || null, nom: p.monster?.name || null, image: chemin(p.monster?.sprite),
      battus: p.stats?.kills || 0, victoires: p.stats?.wins || 0, defaites: p.stats?.losses || 0, niveau: p.stats?.highestLevel || null,
      butin: (Array.isArray(p.loot) ? p.loot : []).map((l) => l && { genre: l.kind, id: code(l.key), nom: l.name || null, image: chemin(l.sprite), fiche: fiche(l.definition) }),
    }));
    // À quoi sert chaque ressource : { ressource: [[genre, ce qu'on fabrique, quantité]] }. Une lecture ratée garde l'ancienne version.
    const usages = {}, noter = (res, genre, quoi, nb) => { if (res && quoi) (usages[res] ||= []).push([genre, quoi, nb]); };
    const complet = [runes, equipement, cuisine].every((x) => x.status === 'fulfilled');
    if (complet) {
      for (const r of liste(runes.value.recipes)) for (const c of liste(r.resourceCosts)) noter(c.resourceType, r.kind === 'rune' ? 'rune' : 'sceau', r.runeId || r.id, c.amount);
      for (const r of liste(equipement.value)) for (const c of liste(r.resourceCosts)) noter(c.resourceType, 'equipement', r.equipmentId, c.amount);
      for (const r of liste(cuisine.value.recipes)) for (const c of liste(r.ingredients)) noter(c.resourceType, 'plat', r.code, c.amount);
    }
    const stocks = ressources.status === 'fulfilled' ? Object.fromEntries(liste(ressources.value.resources).map((r) => [r.Type, r.Quantity])) : avant?.stocks || {};
    return { le: Date.now(), erreur: null, pages, usages: complet ? usages : avant?.usages || {}, stocks };
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-bestiaire', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { bestiaire: avant } = await chrome.storage.local.get('bestiaire'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI && !avant.erreur) return;
      let b;
      try { b = await lireBestiaire(avant); } catch (e) { b = { ...(avant || { pages: null, usages: {}, stocks: {} }), le: avant?.le || 0, erreur: /session/i.test(e.message) ? 'session' : 'lecture', essai: Date.now() }; }
      if (chrome.runtime?.id) await chrome.storage.local.set({ bestiaire: b });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.bestiaireDemande?.newValue) tenter(); });
  chrome.storage.local.get('bestiaireDemande').then(({ bestiaireDemande }) => { if (Date.now() - (bestiaireDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
