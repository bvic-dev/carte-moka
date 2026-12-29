'use strict';
// Le pseudo du joueur, pour pré-remplir la case facultative de « Aider le site ». Lu seulement quand cette page le demande. Uniquement un GET.
// La réponse contient aussi la liste d'amis et l'adresse du compte : seul le pseudo est gardé, le reste est oublié aussitôt.
(() => {
  const JOUR = 86400000;
  globalThis.lirePseudo = async function lirePseudo() {
    const r = await lireJeu('/api/friends'), p = r.ok ? r.corps?.profile?.username : null;
    return typeof p === 'string' && p.trim() && !p.includes('@') ? p.trim().slice(0, 40) : null;
  };
  async function repondre() {
    if (!chrome.runtime?.id) return;
    await navigator.locks.request('moka-pseudo', { ifAvailable: true }, async (verrou) => {
      if (!verrou) return;
      const { pseudo } = await chrome.storage.local.get('pseudo');
      if (pseudo?.nom && Date.now() - pseudo.le < JOUR) return;
      const nom = await lirePseudo();
      if (nom && chrome.runtime?.id) await chrome.storage.local.set({ pseudo: { nom, le: Date.now() } });
    });
  }
  const tenter = () => repondre().catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.pseudoDemande?.newValue) tenter(); });
  chrome.storage.local.get('pseudoDemande').then(({ pseudoDemande }) => { if (Date.now() - (pseudoDemande || 0) < 60000) tenter(); }).catch(() => {});
})();
