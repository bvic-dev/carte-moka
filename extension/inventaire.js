'use strict';
// Écran Inventaire : ressources, plats, sceaux, monnaies, tes offres, le marché et tes caravanes. Lu seulement quand la page le demande, au plus une fois par minute. Uniquement des GET.
// L'équipement, les runes et les recettes viennent des lectures d'Opti et des Ateliers.
(() => {
  const DELAI = 60000, PAUSE = 400; // le marché répond 429 si on lit trop vite
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const texte = (x) => (x && typeof x === 'object' ? (x.Valid ? x.String : null) : x) || null;
  const chemin = (s) => (typeof s === 'string' && s.length < 160 && /\.(webp|png|svg)$/.test(s) ? s.replace(/^\/?(assets\/)?/, '') : null);
  // Une rune mise en vente a un identifiant illisible : sa clé de texte (« rune.mental_confusion ») donne le vrai.
  const bien = (a) => ({ genre: a?.kind || null, id: a?.kind === 'rune' ? String(a.translationKey || '').split('.')[1] || a.definitionCode : a?.definitionCode || null, nb: a?.quantity || 1, image: chemin(a?.spritePath) });
  const prix = (l) => liste(l).map((p) => [p.currencyCode, p.amount]);
  async function lire(url) {
    const r = await lireJeu(url);
    if (!r.ok || !r.corps) throw new Error(r.status === 429 ? 'trop de lectures' : `Lecture impossible (${r.status})`);
    return r.corps;
  }
  async function offres(url) {
    const l = []; let curseur = null;
    for (let page = 0; page < 4; page++) { // 200 offres au plus
      const c = await lire(`${url}${curseur ? `&cursor=${encodeURIComponent(curseur)}` : ''}`);
      if (!Array.isArray(c.listings)) throw new Error('Réponse inattendue : marché');
      l.push(...liste(c.listings)); curseur = c.nextCursor;
      if (!curseur) return { l, tout: true };
      await attendre(PAUSE);
    }
    return { l, tout: false };
  }
  // Ni pseudo ni identifiant de joueur n'est gardé.
  const PARTIES = {
    ressources: async () => { const l = (await lire('/api/player-resources')).resources; if (!Array.isArray(l)) throw new Error('Réponse inattendue : ressources'); return liste(l).map((r) => ({ id: r.Type, nb: r.Quantity || 0, rarete: texte(r.Rarity), image: chemin(r.Sprite) })); },
    plats: async () => liste((await lire('/api/cooking/workshop')).mealItems).map((m) => ({ id: m.recipeCode, nb: m.quantity || 1, etoiles: Number.parseInt(m.starCategory, 10) || null })),
    sceaux: async () => liste((await lire('/api/dungeons/portals/inventory')).seals).map((s) => ({ id: s.sealId, nb: s.quantity || 0 })),
    monnaies: async () => liste((await lire('/api/faction-currencies/balances')).currencyBalances).map((b) => ({ code: b.currencyCode, nom: b.currencyName || null, nb: b.balance || 0 })),
    ventes: async () => { const { l } = await offres('/api/market/me/listings?pageSize=50'); return l.map((x) => ({ ref: x.listingId, ...bien(x.asset), prix: prix(x.prices), etat: x.state || null, le: x.createdAt || null })); },
    marche: async () => { const { l, tout } = await offres('/api/market/listings?pageSize=50&projection=summary'); return { tout, offres: l.map((x) => ({ ref: x.listingId, ...bien(x.asset), prix: prix(x.prices), trajet: x.estimatedTravelSeconds || null })) }; },
    caravanes: async () => liste((await lire('/api/caravans/me')).caravans).map((c) => ({ ...bien(c.asset), sens: c.perspective || null, etat: c.state || null })),
  };
  globalThis.lireInventaire = async function lireInventaire(avant) {
    const o = { le: Date.now(), erreur: null, manques: [] };
    for (const [nom, f] of Object.entries(PARTIES)) {
      try { o[nom] = await f(); } catch (e) {
        if (/session/i.test(e.message)) throw e;
        o[nom] = avant?.[nom] ?? null; o.manques.push(nom); // l'ancienne version vaut mieux qu'un vide
      }
      await attendre(PAUSE);
    }
    if (o.manques.length === Object.keys(PARTIES).length) throw new Error('Lecture impossible');
    return o;
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-inventaire', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { inventaire: avant } = await chrome.storage.local.get('inventaire'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI && !avant.erreur) return;
      let o;
      try { o = await lireInventaire(avant); } catch (e) { o = { ...avant, le: avant?.le || 0, erreur: /session/i.test(e.message) ? 'session' : 'lecture' }; }
      if (chrome.runtime?.id) await chrome.storage.local.set({ inventaire: o });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.inventaireDemande?.newValue) tenter(); });
  chrome.storage.local.get('inventaireDemande').then(({ inventaireDemande }) => { if (Date.now() - (inventaireDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
