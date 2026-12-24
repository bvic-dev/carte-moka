'use strict';
// Écran Ateliers : toutes les recettes, ton stock et ton équipement. Lu seulement quand la page le demande, au plus une fois par 20 secondes. Uniquement des GET.
(() => {
  const DELAI = 20000, PARTIES = ['runes', 'recettes', 'fiches', 'cuisine', 'fonderie', 'sac', 'ressources'];
  const ADRESSES = ['/api/rune-craft/workshop', '/api/equipment/recipes', '/api/equipment/definitions', '/api/cooking/workshop', '/api/idle/processing/recipes', '/api/equipment/inventory', '/api/player-resources'];
  const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const chemin = (s) => (typeof s === 'string' && s.length < 160 && /\.(webp|png|svg)$/.test(s) ? s.replace(/^\/?(assets\/)?/, '') : null);
  const cout = (l) => liste(l).map((c) => [c.resourceType, c.amount]).filter(([r, n]) => typeof r === 'string' && n > 0);
  globalThis.lireAteliers = async function lireAteliers() {
    const [runes, recettes, fiches, cuisine, fonderie, sac, ressources] = await Promise.all(ADRESSES.map(async (url, i) => {
      const r = await lireJeu(url);
      if (!r.ok || !r.corps) throw new Error(`Lecture impossible : ${PARTIES[i]} (${r.status})`);
      return r.corps;
    }));
    const l = [], rune = new Map(liste(runes.runes).map((r) => [r.id, r])), sceau = new Map(liste(runes.seals).map((r) => [r.id, r])), fiche = new Map(liste(fiches).map((d) => [d.id, d]));
    const ficheRune = (d) => ({ image: chemin(d?.sprite), nom: d?.name || null, type: d?.type || null, niveau: d?.requiredLevel || null, mana: d?.manaCost || 0, energie: d?.energyCost || 0, prerequis: liste(d?.requirements).map((q) => [q.statName, q.minimumValue]) });
    const ficheObjet = (d) => ({ image: chemin(d?.sprite), nom: d?.name || null, type: d?.type || null, niveau: d?.requirements?.minLevel || null, stats: liste(d?.statRanges).map((s) => [s.stat, s.min, s.max]) });
    for (const r of liste(runes.recipes)) { const id = r.runeId || r.id; l.push({ genre: r.kind === 'rune' ? 'rune' : 'sceau', id, cout: cout(r.resourceCosts), ...ficheRune(rune.get(r.runeId) || sceau.get(r.id)) }); }
    for (const r of liste(recettes)) l.push({ genre: 'equipement', id: r.equipmentId, cout: cout(r.resourceCosts), ...ficheObjet(fiche.get(r.equipmentId)) });
    // Objets dont le jeu donne la fiche, mais pas la recette : pas encore apprise.
    const apprises = new Set(l.map((r) => r.id));
    const inconnus = [...[...fiche.values()].filter((d) => !apprises.has(d.id)).map((d) => ({ genre: 'equipement', id: d.id, ...ficheObjet(d) })), ...[...rune.values()].filter((d) => !apprises.has(d.id)).map((d) => ({ genre: 'rune', id: d.id, ...ficheRune(d) }))];
    for (const r of liste(cuisine.recipes)) l.push({ genre: 'plat', id: r.code, cout: cout(r.ingredients), donne: r.outputQuantity || 1, effet: r.effectCode || null, duree: r.baseDurationSec || null, niveauCuisine: r.requiredCookingLevel || 0 });
    for (const r of liste(fonderie.recipes)) { const s = liste(r.outputs)[0]; if (s) l.push({ genre: 'fonderie', id: s.resourceType, cout: cout(r.inputs), donne: s.quantity || 1, duree: r.durationSec || null, verrou: r.unlocked === false, batiment: r.requiredBuildingLevel || null }); }
    const possede = {}, stocks = {}, images = {};
    for (const o of liste(sac)) { const p = (possede[o.equipmentId] ||= { nb: 0, portes: 0 }); p.nb++; if (o.equipped) p.portes++; }
    for (const r of liste(ressources.resources)) { stocks[r.Type] = r.Quantity; const c = chemin(r.Sprite); if (c) images[r.Type] = c; }
    // Le jeu n'envoie que les recettes apprises : garder aussi le nombre d'objets qui existent.
    const totaux = { equipement: fiche.size, rune: rune.size };
    return { le: Date.now(), erreur: null, totaux, recettes: l.filter((r) => r.id && r.cout.length), inconnus, possede, stocks, images };
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-ateliers', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { ateliers: avant } = await chrome.storage.local.get('ateliers'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI && !avant.erreur) return;
      let a;
      // Une seule lecture manquante fausserait « fabricable » : tout ou rien, avec l'ancienne version gardée.
      try { a = await lireAteliers(); } catch (e) { a = { ...(avant || { recettes: null, possede: {}, stocks: {}, images: {} }), le: avant?.le || 0, erreur: /session/i.test(e.message) ? 'session' : 'lecture', essai: Date.now() }; }
      if (chrome.runtime?.id) await chrome.storage.local.set({ ateliers: a });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.ateliersDemande?.newValue) tenter(); });
  chrome.storage.local.get('ateliersDemande').then(({ ateliersDemande }) => { if (Date.now() - (ateliersDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
