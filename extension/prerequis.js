'use strict';
// Prérequis de récolte. Le jeu ne les donne que sur la map du gisement : ils sont notés au passage, une fois par ressource. Uniquement des GET.
(() => {
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const extraire = (c) => ({ metier: n(c.minProfessionLevel), stat1: c.primaryStat || null, min1: n(c.minPrimaryStat), stat2: c.secondaryStat || null, min2: n(c.minSecondaryStat), endurance: n(c.minStamina) });
  const cle = (v) => [v.metier, v.stat1, v.min1, v.stat2, v.min2, v.endurance].join(); // le stockage de Chrome change l'ordre des champs
  globalThis.lireApercu = async function lireApercu(site, plus = {}) {
    const r = await lireJeu(`/api/world/resource-sites/${encodeURIComponent(site.siteId)}/preview?${new URLSearchParams({ generation: String(site.generation), expectedCellId: site.cellId, ...plus })}`);
    return r.ok && Array.isArray(r.corps?.candidates) ? r.corps.candidates : null;
  };
  // Un gisement plus exigeant qu'un autre de la même ressource : garder les deux valeurs, la plus basse en premier.
  globalThis.garderPrerequis = async function garderPrerequis(res, candidat) {
    if (!res || !candidat) return;
    const p = extraire(candidat), { prerequis = {} } = await chrome.storage.local.get('prerequis'), vus = (prerequis[res]?.vus || []).filter((v) => cle(v) !== cle(p));
    if (vus.length === (prerequis[res]?.vus || []).length) await chrome.storage.local.set({ prerequis: { ...prerequis, [res]: { le: Date.now(), vus: [...vus, p].sort((a, b) => a.metier - b.metier || a.min1 - b.min1 || a.endurance - b.endurance).slice(0, 5) } } });
  };
  const essais = new Map(); // une ressource hors de portée est redemandée au plus toutes les 20 s
  let encours = false;
  globalThis.noterPrerequis = async function noterPrerequis(sites) {
    if (encours || !chrome.runtime?.id) return;
    encours = true;
    try {
      const { prerequis = {} } = await chrome.storage.local.get('prerequis');
      for (const s of new Map((sites || []).map((x) => [x.resourceType, x])).values()) {
        if (prerequis[s.resourceType] || Date.now() - (essais.get(s.resourceType) || 0) < 20000) continue;
        essais.set(s.resourceType, Date.now());
        await garderPrerequis(s.resourceType, (await lireApercu(s))?.[0]);
      }
    } catch { /* au prochain passage */ } finally { encours = false; }
  };
})();
