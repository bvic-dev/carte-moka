'use strict';
// Écran Quêtes : journal, chroniques de guilde et Arbres Écho (zaaps) réveillés. Lu seulement quand la page le demande, au plus une fois par minute. Uniquement des GET.
(() => {
  const DELAI = 60000;
  const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const nombre = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const chemin = (s) => (typeof s === 'string' && s.length < 160 && /\.(webp|png|svg)$/.test(s) ? s.replace(/^\/?(assets\/)?/, '') : null);
  const gains = (l) => liste(l).map((r) => ({ genre: r.kind || null, id: r.code || r.currencyCode || null, nom: r.label || null, nb: r.amount ?? null, image: chemin(r.spritePath || r.currencySpritePath) }));
  async function lire(url) {
    const r = await lireJeu(url);
    if (!r.ok || !r.corps) throw new Error(`Lecture impossible (${r.status})`);
    return r.corps;
  }
  // Les chroniques citent les autres membres par leur pseudo : seuls les totaux et ta part sont gardés.
  const PARTIES = {
    journal: async () => {
      const j = await lire('/api/quests/journal');
      if (!Array.isArray(j.quests) || !Array.isArray(j.history)) throw new Error('Réponse inattendue : quêtes');
      return {
        actives: liste(j.quests).map((q) => ({ code: q.code, nom: q.title || null, categorie: q.category || null, etat: q.status || null, part: nombre(q.progressPct), avant: Array.isArray(q.prerequisites) ? q.prerequisites.filter((x) => typeof x === 'string') : [], objectifs: liste(q.objectives).map((o) => ({ code: o.code, a: nombre(o.current), sur: nombre(o.target), fini: o.completed === true })),
          besoins: liste(q.resourceRequirements).map((r) => ({ id: r.resourceType || r.code || null, a: nombre(r.current ?? r.owned), sur: nombre(r.required ?? r.amount) })), gains: [...gains(q.rewards), ...gains(q.currencyRewards)], arbres: Array.isArray(q.observations) ? liste(q.observations).map((o) => ({ biome: o.biome || null, etat: o.state || null })) : null })),
        finies: liste(j.history).map((h) => ({ code: h.code, le: h.claimedAt || null, gains: gains(h.rewards) })),
      };
    },
    chroniques: async () => liste((await lire('/api/quests/chronicles')).adventures).map((a) => ({ code: a.code, etat: a.state || null, objectifs: liste(a.goals).map((g) => ({ code: g.code, a: nombre(g.current), sur: nombre(g.target), moi: nombre(g.personal) })) })),
    arbres: async () => { const c = await lire('/api/world-exploration/echoes'); if (!Array.isArray(c.known)) throw new Error('Réponse inattendue : zaaps'); return liste(c.known).map((z) => ({ cell: z.cellId, code: z.code })); },
  };
  globalThis.lireQuetes = async function lireQuetes(avant) {
    const o = { le: Date.now(), erreur: null, manques: [] };
    for (const [nom, f] of Object.entries(PARTIES)) {
      try { o[nom] = await f(); } catch (e) {
        if (/session/i.test(e.message)) throw e;
        o[nom] = avant?.[nom] ?? null; o.manques.push(nom); // sans guilde, les chroniques peuvent manquer
      }
    }
    if (o.manques.includes('journal') && !avant?.journal) throw new Error('Lecture impossible');
    return o;
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-quetes', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { quetes: avant } = await chrome.storage.local.get('quetes'), age = Date.now() - (avant?.le || 0);
      if (age >= 0 && age < DELAI && !avant.erreur) return;
      let o;
      try { o = await lireQuetes(avant); } catch (e) { o = { ...avant, le: avant?.le || 0, erreur: /session/i.test(e.message) ? 'session' : 'lecture' }; }
      if (chrome.runtime?.id) await chrome.storage.local.set({ quetes: o });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.quetesDemande?.newValue) tenter(); });
  chrome.storage.local.get('quetesDemande').then(({ quetesDemande }) => { if (Date.now() - (quetesDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
